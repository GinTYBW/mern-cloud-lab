import { useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import axios from 'axios'
import { setUser } from './store/authSlice.js'
import Avatar from './Avatar.jsx'
import './Profile.css'

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })

function Profile({ onBack, onUnauthorized }) {
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef(null)

  async function uploadAvatar(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const formData = new FormData()
    formData.append('avatar', file)
    setBusy(true)
    setError('')
    try {
      const response = await axios.post('/api/profile/avatar', formData, authConfig())
      dispatch(setUser(response.data.user))
    } catch (requestError) {
      if (requestError.response?.status === 401) onUnauthorized()
      else setError(requestError.response?.data?.message || 'Не удалось загрузить изображение')
    } finally {
      setBusy(false)
    }
  }

  async function deleteAvatar() {
    setBusy(true)
    setError('')
    try {
      const response = await axios.delete('/api/profile/avatar', authConfig())
      dispatch(setUser(response.data.user))
    } catch (requestError) {
      if (requestError.response?.status === 401) onUnauthorized()
      else setError(requestError.response?.data?.message || 'Не удалось удалить аватар')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="profile-layout">
      <button className="profile-back" type="button" onClick={onBack}><span aria-hidden="true">←</span> Вернуться к диску</button>
      <section className="profile-content" aria-labelledby="profile-title">
        <div className="profile-heading">
          <p className="drive-eyebrow">АККАУНТ</p>
          <h1 id="profile-title">Профиль</h1>
          <p>Настройки учётной записи и изображения профиля.</p>
        </div>

        <div className="profile-section">
          <Avatar user={user} className="profile-avatar" onUnauthorized={onUnauthorized} />
          <div className="profile-details">
            <p className="profile-label">EMAIL</p>
            <p className="profile-email">{user?.email}</p>
            <p className="profile-hint">Изображение JPG, PNG или WebP, до 5 МБ.</p>
            {error && <p className="drive-alert" role="alert">{error}</p>}
            <div className="profile-actions">
              <button className="primary-tool-button" type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
                {busy ? 'Сохранение…' : user?.hasAvatar ? 'Заменить изображение' : 'Загрузить изображение'}
              </button>
              {user?.hasAvatar && <button className="tool-button" type="button" disabled={busy} onClick={deleteAvatar}>Удалить аватар</button>}
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={uploadAvatar} />
            </div>
          </div>
        </div>

        <div className="profile-meta"><span>Идентификатор аккаунта</span><code>{user?.id}</code></div>
      </section>
    </main>
  )
}

export default Profile
