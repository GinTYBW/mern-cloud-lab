import { useEffect, useState } from 'react'
import axios from 'axios'

function Avatar({ user, className = '', onUnauthorized }) {
  const [imageUrl, setImageUrl] = useState('')

  useEffect(() => {
    let objectUrl = ''
    let cancelled = false

    async function loadAvatar() {
      if (!user?.hasAvatar) return
      try {
        const response = await axios.get('/api/profile/avatar', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
          responseType: 'blob',
        })
        objectUrl = URL.createObjectURL(response.data)
        if (!cancelled) setImageUrl(objectUrl)
        else URL.revokeObjectURL(objectUrl)
      } catch (error) {
        if (error.response?.status === 401) onUnauthorized()
      }
    }

    loadAvatar()
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [user?.hasAvatar, user?.avatarVersion, onUnauthorized])

  return (
    <span className={`user-avatar ${className}`}>
      {user?.hasAvatar && imageUrl ? <img src={imageUrl} alt="" /> : <span>{user?.email?.slice(0, 1).toUpperCase()}</span>}
    </span>
  )
}

export default Avatar
