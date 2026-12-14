import { useEffect, useEffectEvent, useRef, useState } from 'react'
import axios from 'axios'
import './Drive.css'

const tokenConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
const bytesInGb = 1024 ** 3

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} КБ`
  if (bytes < bytesInGb) return `${(bytes / 1024 ** 2).toFixed(1)} МБ`
  return `${(bytes / bytesInGb).toFixed(2)} ГБ`
}

function formatDate(date) {
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(date))
}

function Drive({ onUnauthorized }) {
  const [files, setFiles] = useState([])
  const [quota, setQuota] = useState({ diskSpace: 0, usedSpace: 0 })
  const [folderStack, setFolderStack] = useState([])
  const [sort, setSort] = useState('type')
  const [view, setView] = useState('list')
  const [search, setSearch] = useState('')
  const [folderDialog, setFolderDialog] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef(null)
  const dragDepth = useRef(0)
  const currentFolder = folderStack.at(-1)

  const loadDrive = useEffectEvent(async () => {
    try {
      const params = new URLSearchParams({ sort })
      if (currentFolder) params.set('parent', currentFolder._id)
      const [fileResponse, quotaResponse] = await Promise.all([
        axios.get(`/api/files?${params}`, tokenConfig()),
        axios.get('/api/files/quota', tokenConfig()),
      ])
      setFiles(fileResponse.data)
      setQuota(quotaResponse.data)
    } catch (requestError) {
      if (requestError.response?.status === 401) onUnauthorized()
      else setError(requestError.response?.data?.message || 'Не удалось загрузить содержимое диска')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    queueMicrotask(() => loadDrive())
  }, [currentFolder?._id, refreshKey, sort])

  async function createFolder(event) {
    event.preventDefault()
    try {
      await axios.post('/api/files/folders', {
        name: folderName,
        parent: currentFolder?._id,
      }, tokenConfig())
      setFolderName('')
      setFolderDialog(false)
      setLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось создать папку')
    }
  }

  async function uploadSelectedFiles(selectedFiles) {
    for (const file of selectedFiles) {
      const body = new FormData()
      body.append('file', file)
      if (currentFolder) body.append('parent', currentFolder._id)
      setUploadProgress({ name: file.name, value: 0 })
      try {
        await axios.post('/api/files/upload', body, {
          ...tokenConfig(),
          onUploadProgress(progressEvent) {
            if (progressEvent.total) {
              setUploadProgress({ name: file.name, value: Math.round(progressEvent.loaded * 100 / progressEvent.total) })
            }
          },
        })
        setLoading(true)
        setRefreshKey((key) => key + 1)
      } catch (requestError) {
        setError(requestError.response?.data?.message || `Не удалось загрузить ${file.name}`)
      }
    }
    setUploadProgress(null)
  }

  function uploadFiles(event) {
    const selectedFiles = Array.from(event.target.files || [])
    event.target.value = ''
    uploadSelectedFiles(selectedFiles)
  }

  function handleDragEnter(event) {
    event.preventDefault()
    dragDepth.current += 1
    setDragging(true)
  }

  function handleDragLeave(event) {
    event.preventDefault()
    dragDepth.current -= 1
    if (dragDepth.current <= 0) {
      dragDepth.current = 0
      setDragging(false)
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    uploadSelectedFiles(Array.from(event.dataTransfer.files || []))
  }

  async function downloadFile(file) {
    try {
      const response = await axios.get(`/api/files/download/${file._id}`, {
        ...tokenConfig(),
        responseType: 'blob',
      })
      const downloadUrl = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = downloadUrl
      anchor.download = file.name
      anchor.click()
      URL.revokeObjectURL(downloadUrl)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось скачать файл')
    }
  }

  async function deleteEntry(file) {
    if (!window.confirm(`Удалить «${file.name}»?`)) return
    try {
      await axios.delete(`/api/files/${file._id}`, tokenConfig())
      setLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось удалить объект')
    }
  }

  async function searchFiles(event) {
    const value = event.target.value
    setSearch(value)
    if (!value.trim()) {
      setLoading(true)
      setRefreshKey((key) => key + 1)
      return
    }
    setLoading(true)
    try {
      const response = await axios.get(`/api/files/search?q=${encodeURIComponent(value)}`, tokenConfig())
      setFiles(response.data)
      setError('')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Ошибка поиска')
    } finally {
      setLoading(false)
    }
  }

  function openFolder(folder) {
    setSearch('')
    setLoading(true)
    setFolderStack((stack) => [...stack, folder])
  }

  function goToFolder(index) {
    setSearch('')
    setLoading(true)
    setFolderStack((stack) => stack.slice(0, index + 1))
  }

  const usedPercent = quota.diskSpace ? Math.min(100, quota.usedSpace / quota.diskSpace * 100) : 0

  return (
    <main className="drive-layout">
      <aside className="drive-sidebar">
        <p className="drive-side-label">ХРАНИЛИЩЕ</p>
        <button className="drive-side-link is-current" type="button" onClick={() => { setSearch(''); setFolderStack([]) }}>
          <span className="side-link-icon">▤</span> Мой диск
        </button>
        <div className="quota-block">
          <div className="quota-heading"><span>Место в облаке</span><span>{Math.round(usedPercent)}%</span></div>
          <div className="quota-track"><span style={{ width: `${usedPercent}%` }} /></div>
          <p>{formatBytes(quota.usedSpace)} из {formatBytes(quota.diskSpace)}</p>
        </div>
        <div className="sidebar-note"><span className="sidebar-note__dot" />Хранилище подключено</div>
      </aside>

      <section
        className={`drive-main${dragging ? ' is-dragging' : ''}`}
        aria-label="Файловый диск"
        onDragEnter={handleDragEnter}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="drive-heading">
          <div>
            <p className="drive-eyebrow">ВАШЕ ПРОСТРАНСТВО</p>
            <h1>{search ? 'Результаты поиска' : currentFolder?.name || 'Мой диск'}</h1>
          </div>
          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input value={search} onChange={searchFiles} placeholder="Поиск файлов" aria-label="Поиск файлов" />
            <kbd>/</kbd>
          </label>
        </div>

        <div className="drive-toolbar">
          <nav className="breadcrumbs" aria-label="Путь папки">
            <button type="button" onClick={() => { setSearch(''); setFolderStack([]) }}>Мой диск</button>
            {folderStack.map((folder, index) => (
              <span className="breadcrumb-item" key={folder._id}>
                <span aria-hidden="true">/</span>
                <button type="button" onClick={() => goToFolder(index)}>{folder.name}</button>
              </span>
            ))}
          </nav>
          <div className="drive-actions">
            <label className="sort-control">Сортировка
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="type">Тип</option>
                <option value="name">Имя</option>
                <option value="date">Дата</option>
                <option value="size">Размер</option>
              </select>
            </label>
            <div className="view-switch" role="group" aria-label="Вид файлов">
              <button type="button" className={view === 'list' ? 'is-selected' : ''} aria-label="Список" aria-pressed={view === 'list'} title="Список" onClick={() => setView('list')}>☷</button>
              <button type="button" className={view === 'plate' ? 'is-selected' : ''} aria-label="Плитка" aria-pressed={view === 'plate'} title="Плитка" onClick={() => setView('plate')}>▦</button>
            </div>
            <button className="tool-button" type="button" onClick={() => setFolderDialog(true)}><span aria-hidden="true">＋</span> Новая папка</button>
            <button className="primary-tool-button" type="button" onClick={() => fileInput.current?.click()}><span aria-hidden="true">↑</span> Загрузить
              <input ref={fileInput} type="file" multiple hidden onChange={uploadFiles} />
            </button>
          </div>
        </div>

        {error && <div className="drive-alert" role="alert">{error}<button type="button" aria-label="Закрыть сообщение" onClick={() => setError('')}>×</button></div>}
        {uploadProgress && <div className="upload-status"><span>Загрузка: {uploadProgress.name}</span><div className="upload-status-track"><span style={{ width: `${uploadProgress.value}%` }} /></div><b>{uploadProgress.value}%</b></div>}

        {view === 'list' ? <div className="file-table-wrap">
          <table className="file-table">
            <thead><tr><th>Название</th><th>Тип</th><th>Дата изменения</th><th>Размер</th><th><span className="sr-only">Действия</span></th></tr></thead>
            <tbody>
              {loading ? <tr><td className="table-message" colSpan="5">Загружаем файлы…</td></tr> : files.length === 0 ? <tr><td className="table-message" colSpan="5">{search ? 'Ничего не найдено' : 'Здесь пока пусто. Создайте папку или загрузите файл.'}</td></tr> : files.map((file) => (
                <tr key={file._id}>
                  <td>
                    <button className="file-name-button" type="button" onClick={() => file.type === 'dir' && !search ? openFolder(file) : file.type === 'file' ? downloadFile(file) : undefined}>
                      <span className={`entry-icon ${file.type === 'dir' ? 'entry-icon--folder' : ''}`} aria-hidden="true">{file.type === 'dir' ? '▰' : '▧'}</span>
                      <span>{file.name}</span>
                    </button>
                  </td>
                  <td>{file.type === 'dir' ? 'Папка' : file.mimeType?.split('/').pop()?.toUpperCase() || 'Файл'}</td>
                  <td>{formatDate(file.updatedAt || file.createdAt)}</td>
                  <td>{file.type === 'dir' ? '—' : formatBytes(file.size)}</td>
                  <td className="row-actions">
                    {file.type === 'file' && <button type="button" title="Скачать файл" aria-label={`Скачать ${file.name}`} onClick={() => downloadFile(file)}>↓</button>}
                    <button type="button" title="Удалить" aria-label={`Удалить ${file.name}`} onClick={() => deleteEntry(file)}>×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div> : <div className="file-plate-grid">
          {loading ? <p className="plate-message">Загружаем файлы…</p> : files.length === 0 ? <p className="plate-message">{search ? 'Ничего не найдено' : 'Здесь пока пусто. Создайте папку или загрузите файл.'}</p> : files.map((file) => (
            <article className="file-plate-item" key={file._id}>
              <button className="plate-open" type="button" onClick={() => file.type === 'dir' && !search ? openFolder(file) : file.type === 'file' ? downloadFile(file) : undefined}>
                <span className={`plate-icon ${file.type === 'dir' ? 'plate-icon--folder' : ''}`} aria-hidden="true">{file.type === 'dir' ? '▰' : '▧'}</span>
                <span className="plate-name">{file.name}</span>
                <span className="plate-info">{file.type === 'dir' ? 'Папка' : formatBytes(file.size)}</span>
              </button>
              <div className="plate-actions">
                {file.type === 'file' && <button type="button" aria-label={`Скачать ${file.name}`} title="Скачать файл" onClick={() => downloadFile(file)}>↓</button>}
                <button type="button" aria-label={`Удалить ${file.name}`} title="Удалить" onClick={() => deleteEntry(file)}>×</button>
              </div>
            </article>
          ))}
        </div>}
        <div className="drive-bottomline"><span>{files.length} объектов</span><span>Файлы доступны только владельцу аккаунта</span></div>
        {dragging && <div className="drive-drop-overlay" aria-live="polite"><span className="drop-icon" aria-hidden="true">↓</span><strong>Перетащите файлы сюда</strong><span>Загрузка в {currentFolder?.name || 'Мой диск'}</span></div>}
      </section>

      {folderDialog && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFolderDialog(false) }}>
        <form className="folder-dialog" onSubmit={createFolder}>
          <div className="dialog-heading"><div><p className="drive-eyebrow">НОВЫЙ ОБЪЕКТ</p><h2>Создать папку</h2></div><button type="button" aria-label="Закрыть" onClick={() => setFolderDialog(false)}>×</button></div>
          <label className="field"><span className="field__label">Название папки</span><span className="field__control"><input autoFocus maxLength="120" value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="Например, Документы" required /></span></label>
          <div className="dialog-actions"><button className="tool-button" type="button" onClick={() => setFolderDialog(false)}>Отмена</button><button className="primary-tool-button" type="submit">Создать папку</button></div>
        </form>
      </div>}
    </main>
  )
}

export default Drive
