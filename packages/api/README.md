# `@webcasa/api`

Typed TypeScript / Fetch OpenAPI client for the **[Web.Casa 2.0](https://web.casa)** self-hosted PaaS REST API.

## Installation

```bash
bun add @webcasa/api
# or
npm install @webcasa/api
```

## Usage

```ts
import { getProjects, getCurrentUser } from '@webcasa/api'
import { createClient, createConfig } from '@webcasa/api/client'

const client = createClient(
  createConfig({
    baseUrl: 'https://console.example.com/api',
    headers: {
      Authorization: `Bearer ${process.env.WEBCASA_API_KEY}`,
    },
  })
)

const { data: me } = await getCurrentUser({ client })
const { data: projects } = await getProjects({ client })
console.log(me?.email, projects?.total)
```

## Links

- **Documentation**: [https://web.casa/en/docs/](https://web.casa/en/docs/)
- **Repository**: [https://github.com/web-casa/webcasa](https://github.com/web-casa/webcasa)
- **License**: MIT OR Apache-2.0
