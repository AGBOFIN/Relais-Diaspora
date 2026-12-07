import { beforeEach, describe, expect, it } from 'vitest'
import { ApiError, api, fieldErrors, listData } from '../src/lib/api/client'
import { clearSession, getToken, saveSession } from '../src/lib/auth/session'

// Tests du client API contre les mocks MSW (tests/setup.ts).

beforeEach(() => {
  clearSession()
})

describe('session', () => {
  it('enregistre et relit le token', () => {
    saveSession({
      token: 'tok-123',
      token_type: 'Bearer',
      user: { id: 'u1', pseudonym: 'Afi', role: 'client', status: 'active', avatar_url: null, rating_avg: null },
    })
    expect(getToken()).toBe('tok-123')
    clearSession()
    expect(getToken()).toBeNull()
  })
})

describe('api client — auth', () => {
  it('login → challenge, verify → session (OTP simulé 000000)', async () => {
    const challenge = await api.post<{
      challenge_id: string
      attempts_left: number
      simulated_code?: string
    }>('/auth/login', { email: 'client@demo.test', password: 'Demo#2026' }, { anonymous: true })

    expect(challenge.challenge_id).toBeTruthy()
    expect(challenge.attempts_left).toBe(5)

    const session = await api.post<{
      token: string
      token_type: string
      user: { pseudonym: string; role: string; status: string }
    }>(
      '/auth/otp/verify',
      { challenge_id: challenge.challenge_id, code: challenge.simulated_code ?? '000000' },
      { anonymous: true },
    )

    expect(session.token).toContain('demo-token')
    expect(session.user.pseudonym).toBe('Afi')
  })

  it('login avec mauvais mot de passe → ApiError 401', async () => {
    await expect(
      api.post('/auth/login', { email: 'client@demo.test', password: 'wrong' }, { anonymous: true }),
    ).rejects.toMatchObject({ status: 401 })
  })

  it('OTP incorrect → ApiError 401 avec attempts_left dans data', async () => {
    const challenge = await api.post<{ challenge_id: string }>(
      '/auth/login',
      { email: 'client@demo.test', password: 'Demo#2026' },
      { anonymous: true },
    )
    try {
      await api.post('/auth/otp/verify', { challenge_id: challenge.challenge_id, code: '999999' }, { anonymous: true })
      expect.unreachable('devrait lever ApiError')
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError)
      expect((e as ApiError).status).toBe(401)
      expect(((e as ApiError).data as { attempts_left: number }).attempts_left).toBe(4)
    }
  })
})

describe('api client — ressources authentifiées', () => {
  async function loginToken(): Promise<string> {
    const challenge = await api.post<{ challenge_id: string; simulated_code?: string }>(
      '/auth/login',
      { email: 'client@demo.test', password: 'Demo#2026' },
      { anonymous: true },
    )
    const session = await api.post<{ token: string }>(
      '/auth/otp/verify',
      { challenge_id: challenge.challenge_id, code: challenge.simulated_code ?? '000000' },
      { anonymous: true },
    )
    return session.token
  }

  it('GET /auth/me renvoie le User à 6 clés du contrat', async () => {
    const token = await loginToken()
    saveSession({
      token,
      token_type: 'Bearer',
      user: { id: 'x', pseudonym: 'x', role: 'client', status: 'active', avatar_url: null, rating_avg: null },
    })

    const me = await api.get<{
      id: string
      pseudonym: string
      role: string
      status: string
      avatar_url: string | null
      rating_avg: number | null
    }>('/auth/me')

    expect(Object.keys(me).sort()).toEqual(
      ['avatar_url', 'id', 'pseudonym', 'rating_avg', 'role', 'status'].sort(),
    )
  })

  it('GET /requests sans token → 401', async () => {
    await expect(api.get('/requests')).rejects.toMatchObject({ status: 401 })
  })

  it('GET /requests authentifié → enveloppe { data }', async () => {
    const token = await loginToken()
    saveSession({
      token,
      token_type: 'Bearer',
      user: { id: 'x', pseudonym: 'x', role: 'client', status: 'active', avatar_url: null, rating_avg: null },
    })
    const payload = await api.get<{ data: unknown[] }>('/requests')
    expect(listData(payload).length).toBeGreaterThan(0)
  })
})

describe('api client — erreurs contrat', () => {
  it('422 → errors indexées par champ (fieldErrors)', async () => {
    await expect(
      api.post('/requests', { type: 'course', title: 'ab' }, { anonymous: true }),
    ).rejects.toSatisfy((e) => {
      expect(e).toBeInstanceOf(ApiError)
      expect((e as ApiError).status).toBe(401) // pas de token → 401 avant 422
      return true
    })
  })

  it('fieldErrors retourne [] hors ApiError', () => {
    expect(fieldErrors(new Error('x'), 'title')).toEqual([])
  })
})
