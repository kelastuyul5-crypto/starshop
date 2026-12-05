'use server'

import { headers } from "next/headers"
import { createClient } from "../utils/server"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8
const MIN_USERNAME_LENGTH = 3
const MAX_USERNAME_LENGTH = 30

function getSafeOrigin(requestOrigin: string | null): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL
  if (configured) return configured.replace(/\/$/, '')

  // Fall back to the request origin only if it is a well-formed http(s) URL.
  if (requestOrigin) {
    try {
      const url = new URL(requestOrigin)
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return url.origin
      }
    } catch {
      // ignore invalid origin
    }
  }
  return null
}

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  if (!email || !password) {
    return { error: 'Email dan password wajib diisi.' }
  }

  const supabase = await createClient()
  // Login
  const { data: { user }, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) return { error: 'Email atau password salah.' }
  if (!user) return { error: 'Email atau password salah.' }

  // Cek Role
  const { data: profile, error: profilError } = await supabase
    .from('profiles')
    .select('role')
    .eq('idProfil', user.id)
    .single()

  if (profilError) {
    return { success: true, redirectUrl: '/' }
  }

  const role = profile?.role?.toLowerCase()

  if (role === 'admin' || role === 'boss') {
    return { success: true, redirectUrl: '/dashboard' }
  } else {
    return { success: true, redirectUrl: '/' }
  }
}

export async function registerAction(formData: FormData) {
  const email = (formData.get('email') as string || '').trim()
  const password = formData.get('password') as string || ''
  const username = (formData.get('username') as string || '').trim()

  if (!EMAIL_PATTERN.test(email)) {
    return { error: 'Format email tidak valid.' }
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter.` }
  }
  if (username.length < MIN_USERNAME_LENGTH || username.length > MAX_USERNAME_LENGTH) {
    return { error: `Username harus ${MIN_USERNAME_LENGTH}-${MAX_USERNAME_LENGTH} karakter.` }
  }

  const supabase = await createClient()
  const origin = getSafeOrigin((await headers()).get('origin'))

  if (!origin) {
    return { error: 'Konfigurasi server tidak valid.' }
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username,
      },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  })

  if (error) {
    return { error: 'Registrasi gagal. Silakan coba lagi.' }
  }

  return { success: true }
}
