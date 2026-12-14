import { useCallback, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { clearAuthFeedback, loginAccount, logout, registerAccount, restoreSession } from './store/authSlice.js'
import Drive from './Drive.jsx'
import Profile from './Profile.jsx'
import Avatar from './Avatar.jsx'
import './App.css'
import './Drive.css'

function App() {
  const dispatch = useDispatch()
  const { user, status, message, error } = useSelector((state) => state.auth)
  const [page, setPage] = useState(() => window.location.pathname.slice(1) || 'login')
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    dispatch(restoreSession())
  }, [dispatch])

  useEffect(() => {
    const syncPage = () => {
      setPage(window.location.pathname.slice(1) || 'login')
      dispatch(clearAuthFeedback())
    }
    window.addEventListener('popstate', syncPage)
    return () => window.removeEventListener('popstate', syncPage)
  }, [dispatch])

  function navigate(nextPage) {
    const path = `/${nextPage}`
    window.history.pushState({}, '', path)
    setPage(nextPage)
    dispatch(clearAuthFeedback())
    setShowPassword(false)
  }

  function handleSubmit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const credentials = {
      email: formData.get('email'),
      password: formData.get('password'),
    }
    dispatch(isRegistration ? registerAccount(credentials) : loginAccount(credentials))
  }

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token')
    dispatch(logout())
    window.history.pushState({}, '', '/login')
    setPage('login')
  }, [dispatch])

  const isRegistration = page === 'registration'

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/login" onClick={(event) => { event.preventDefault(); navigate('login') }} aria-label="MERN CLOUD, на главную">
          <span className="wordmark__icon" aria-hidden="true"><span /></span>
          <span>MERN <b>CLOUD</b></span>
        </a>
        {user ? (
          <div className="topbar__account">
            <button type="button" className={`profile-shortcut ${page === 'profile' ? 'is-active' : ''}`} onClick={() => navigate('profile')}><Avatar user={user} onUnauthorized={handleLogout} />Профиль</button>
            <span>{user.email}</span>
            <button type="button" onClick={handleLogout}>Выйти</button>
          </div>
        ) : (
          <nav className="topbar__nav" aria-label="Авторизация">
            <a href="/login" className={!isRegistration ? 'is-active' : ''} aria-current={!isRegistration ? 'page' : undefined} onClick={(event) => { event.preventDefault(); navigate('login') }}>Войти</a>
            <a href="/registration" className={isRegistration ? 'is-active' : ''} aria-current={isRegistration ? 'page' : undefined} onClick={(event) => { event.preventDefault(); navigate('registration') }}>Регистрация</a>
          </nav>
        )}
      </header>

      {user ? (page === 'profile' ? <Profile onBack={() => navigate('drive')} onUnauthorized={handleLogout} /> : <Drive onUnauthorized={handleLogout} />) : <main className="auth-layout">
        <section className="auth-intro" aria-label="MERN Cloud">
          <div className="intro-mark" aria-hidden="true">
            <span className="intro-mark__orbit intro-mark__orbit--one" />
            <span className="intro-mark__orbit intro-mark__orbit--two" />
            <span className="intro-mark__core" />
            <span className="intro-mark__spark intro-mark__spark--one" />
            <span className="intro-mark__spark intro-mark__spark--two" />
          </div>
          <p className="eyebrow">ЛИЧНОЕ ПРОСТРАНСТВО</p>
          <h1>Всё важное<br />начинается здесь.</h1>
          <p className="intro-caption">MERN CLOUD <span>·</span> YOUR FILES, YOUR SPACE</p>
          <div className="intro-rule" aria-hidden="true"><span /></div>
        </section>
        <section className="auth-panel" aria-labelledby="form-title">
          <div className="panel-topline"><span>01 / ДОСТУП</span><span className="status-dot">● <span>ACCOUNT ACCESS</span></span></div>
          {user ? (
            <div className="account-state">
              <p className="panel-kicker">АВТОРИЗАЦИЯ ЗАВЕРШЕНА</p>
              <h2 id="form-title">Вы вошли</h2>
              <p className="form-subtitle">JWT-сессия активна для аккаунта:</p>
              <p className="account-state__email">{user.email}</p>
              <button className="submit-button" type="button" onClick={handleLogout}>
                <span>Выйти из аккаунта</span>
                <span className="submit-button__arrow" aria-hidden="true">↗</span>
              </button>
            </div>
          ) : (
            <>
              <p className="panel-kicker">{isRegistration ? 'НОВЫЙ АККАУНТ' : 'С ВОЗВРАЩЕНИЕМ'}</p>
              <h2 id="form-title">{isRegistration ? 'Регистрация' : 'Авторизация'}</h2>
              <p className="form-subtitle">{isRegistration ? 'Создайте аккаунт, чтобы продолжить.' : 'Введите данные своего аккаунта.'}</p>

              <form className="auth-form" onSubmit={handleSubmit}>
                <label className="field">
                  <span className="field__label">Электронная почта</span>
                  <span className="field__control">
                    <span className="field__glyph" aria-hidden="true">@</span>
                    <input type="email" name="email" autoComplete="email" placeholder="name@example.com" required />
                  </span>
                </label>
                <label className="field">
                  <span className="field__label">Пароль</span>
                  <span className="field__control">
                    <span className="field__glyph field__glyph--lock" aria-hidden="true" />
                    <input type={showPassword ? 'text' : 'password'} name="password" autoComplete={isRegistration ? 'new-password' : 'current-password'} placeholder="Минимум 4 символа" minLength={4} maxLength={12} required />
                    <button className="password-toggle" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}>{showPassword ? 'СКРЫТЬ' : 'ПОКАЗАТЬ'}</button>
                  </span>
                </label>
                {error && <p className="form-notice form-notice--error" role="alert">{error}</p>}
                {message && <p className="form-notice" role="status">{message}</p>}
                <button className="submit-button" type="submit" disabled={status === 'loading'}>
                  <span>{status === 'loading' ? 'Подождите…' : isRegistration ? 'Зарегистрироваться' : 'Войти'}</span>
                  <span className="submit-button__arrow" aria-hidden="true">↗</span>
                </button>
              </form>

              <p className="switch-prompt">
                {isRegistration ? 'Уже есть аккаунт?' : 'Впервые здесь?'}{' '}
                <button type="button" onClick={() => navigate(isRegistration ? 'login' : 'registration')}>
                  {isRegistration ? 'Войти' : 'Создать аккаунт'}
                </button>
              </p>
            </>
          )}
          <div className="panel-footer"><span>MERN CLOUD</span><span>EST. 2020</span></div>
        </section>
      </main>}
      <footer className="page-footer"><span>© MERN CLOUD</span><span>01 — AUTHENTICATION</span></footer>
    </div>
  )
}

export default App
