import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import axios from 'axios'

function errorMessage(error) {
  return error.response?.data?.message || 'Не удалось связаться с сервером'
}

export const registerAccount = createAsyncThunk(
  'auth/register',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await axios.post('/api/auth/registration', credentials)
      return response.data.message
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const loginAccount = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await axios.post('/api/auth/login', credentials)
      localStorage.setItem('token', response.data.token)
      return response.data.user
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const restoreSession = createAsyncThunk(
  'auth/restoreSession',
  async (_, { rejectWithValue }) => {
    const token = localStorage.getItem('token')
    if (!token) return rejectWithValue(null)

    try {
      const response = await axios.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      return response.data.user
    } catch (error) {
      localStorage.removeItem('token')
      return rejectWithValue(errorMessage(error))
    }
  },
)

const initialState = {
  user: null,
  status: 'idle',
  message: '',
  error: '',
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action) {
      state.user = action.payload
    },
    logout(state) {
      state.user = null
      state.status = 'idle'
      state.message = ''
      state.error = ''
    },
    clearAuthFeedback(state) {
      state.message = ''
      state.error = ''
    },
  },
  extraReducers(builder) {
    builder
      .addCase(registerAccount.pending, (state) => {
        state.status = 'loading'
        state.message = ''
        state.error = ''
      })
      .addCase(registerAccount.fulfilled, (state, action) => {
        state.status = 'idle'
        state.message = action.payload
      })
      .addCase(registerAccount.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.payload || ''
      })
      .addCase(loginAccount.pending, (state) => {
        state.status = 'loading'
        state.message = ''
        state.error = ''
      })
      .addCase(loginAccount.fulfilled, (state, action) => {
        state.user = action.payload
        state.status = 'idle'
      })
      .addCase(loginAccount.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.payload || ''
      })
      .addCase(restoreSession.pending, (state) => {
        state.status = 'loading'
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.user = action.payload
        state.status = 'idle'
      })
      .addCase(restoreSession.rejected, (state) => {
        state.status = 'idle'
      })
  },
})

export const { clearAuthFeedback, logout, setUser } = authSlice.actions
export default authSlice.reducer