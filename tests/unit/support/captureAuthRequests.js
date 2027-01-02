import BtApiAuth from '@/endpoints/BtApiAuth'

// Records what axios would put on the wire, without a network.
export function captureAuthRequests() {
  const requests = []
  const original = BtApiAuth.defaults.adapter

  BtApiAuth.defaults.adapter = async (config) => {
    requests.push({
      method: config.method,
      url: BtApiAuth.getUri(config),
      body: config.data ? JSON.parse(config.data) : undefined,
      authorization: config.headers.Authorization,
    })
    return { data: {}, status: 200, statusText: 'OK', headers: { authorization: 'Bearer test-jwt' }, config }
  }

  return { requests, restore: () => { BtApiAuth.defaults.adapter = original } }
}
