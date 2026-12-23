<div align="center">

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg" />
  <img src="assets/logo.svg" alt="NyxContact" width="112" height="112" />
</picture>

# NyxContact

**A small contact form API for Cloudflare Workers.**<br />
Your site posts the form, NyxContact checks it and sends it to your inbox.

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![Hono](https://img.shields.io/badge/Hono-5-7477F5?style=flat-square&logo=hono&logoColor=white)](https://hono.dev)
[![Bun](https://img.shields.io/badge/Bun-1.5-33368F?style=flat-square&logo=bun&logoColor=white)](https://bun.sh)

[**Use it**](#use-it) · [Configure](#configure) · [Deploy](#deploy)

<img src="assets/email-preview.png" alt="A contact message as it arrives in the inbox" width="560" />

</div>

## Features

- **Spam protection**: every message needs a valid [Turnstile](https://developers.cloudflare.com/turnstile/) token.
- **Rate limiting**: 5 requests per minute for each IP address.
- **Strict validation**: bad input is rejected before the Turnstile token is spent, so visitors can fix a typo and resend.
- **Locked to your site**: browsers can only call it from the origins you allow.
- **Reply directly**: replies go to the visitor, not to the sending address.
- **Nothing stored**: messages are emailed through [Resend](https://resend.com) and never saved by the API.

## Use it

Send the form as JSON, with the token from the Turnstile widget in a header:

```ts
const res = await fetch("https://<your-worker>/contact", {
	method: "POST",
	headers: {
		"Content-Type": "application/json",
		"cf-turnstile-response": turnstileToken,
	},
	body: JSON.stringify({ name, email, subject, message }),
});
```

| Field     | Rules                                         |
| --------- | --------------------------------------------- |
| `name`    | Required, one line, up to 100 characters      |
| `email`   | Required, valid address, up to 254 characters |
| `subject` | Required, one line, up to 200 characters      |
| `message` | Required, up to 5000 characters               |

Every response is JSON with a `code` and a `message`:

| Status | Code                            | Meaning                                            |
| ------ | ------------------------------- | -------------------------------------------------- |
| 200    | `MESSAGE_SENT`                  | The email was accepted for delivery                |
| 400    | `VALIDATION_ERROR`              | Invalid fields, listed by name in `issues`         |
| 400    | `BAD_REQUEST`                   | The body is not valid JSON                         |
| 400    | `TURNSTILE_TOKEN_MISSING`       | The Turnstile header is missing                    |
| 400    | `UNABLE_TO_IDENTIFY_CLIENT`     | The request has no client IP address               |
| 403    | `TURNSTILE_VERIFICATION_FAILED` | The token is invalid, expired or already used      |
| 404    | `NOT_FOUND`                     | No such route                                      |
| 413    | `PAYLOAD_TOO_LARGE`             | The body is over 64 KB                             |
| 429    | `RATE_LIMIT_EXCEEDED`           | Too many requests from this IP address             |
| 500    | `INTERNAL_ERROR`                | Something unexpected went wrong                    |
| 502    | `EMAIL_SEND_FAILED`             | Resend did not accept the email                    |
| 503    | `TURNSTILE_UNAVAILABLE`         | Turnstile could not be reached or is misconfigured |

The API also documents itself: open `/docs` for an interactive reference, or `/openapi.json` for the OpenAPI document.

> [!NOTE]
> Turnstile tokens work once. Reset the widget before retrying after a 403, 502 or 503.

## Configure

> [!IMPORTANT]
> [Fork this repository](https://github.com/islamzaoui/nyx-contact/fork) and change the variables before you deploy. The ones in the repository are mine: leave them and your messages come to my inbox, while your site is blocked by CORS.

Edit these in [`cloudflare.config.ts`](cloudflare.config.ts) and commit them to your fork:

| Variable             | Value                                                                        |
| -------------------- | ---------------------------------------------------------------------------- |
| `CONTACT_TO_EMAIL`   | The inbox that receives messages                                             |
| `ALLOWED_ORIGINS`    | Comma-separated origins that may call the API, such as `https://example.com` |
| `CONTACT_FROM_EMAIL` | The sending address, on a domain verified in Resend                          |

`workersDev` is off, so the Worker has no public URL until you add a custom domain. Set it to `true` to use a `workers.dev` URL instead.

Secrets go in `.env`, which git ignores. Never put them in the config:

| Secret                 | Value                                   |
| ---------------------- | --------------------------------------- |
| `TURNSTILE_SECRET_KEY` | The secret key of your Turnstile widget |
| `RESEND_API_KEY`       | Your Resend API key                     |

> [!NOTE]
> The default sender, `onboarding@resend.dev`, only delivers to your own Resend account's address.

## Development

You need [Bun](https://bun.sh) 1.5+.

```bash
bun install
cp .env.example .env   # then add your Resend API key
bun dev
```

`bun dev` sends real emails to `CONTACT_TO_EMAIL`.

### Check

```bash
bun run test        # tests, with Turnstile and Resend stubbed
bun run lint        # Biome
bun run typecheck   # TypeScript
```

### Project structure

```
src/routes/       the contact endpoint, its schema and its OpenAPI docs
src/middleware/   CORS, rate limit, body limit, validation, Turnstile
src/services/     Turnstile and Resend clients
src/emails/       the email template
```

## Deploy

[Configure](#configure) your fork first. For the first deploy, put your real secrets in `.env`, not the Turnstile test key, and upload them with the Worker:

```bash
bunx cf auth login
bun run deploy --secrets-file .env
```

After that, `bun run deploy` is enough: the Worker keeps its secrets. Pass `--secrets-file .env` again only to change them. It uploads everything in the file, so keep only the two secrets there.

Unless you turned `workersDev` on, add a custom domain to the Worker in the Cloudflare dashboard.

## Built with

| Layer      | Stack                                                                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| API        | [Hono](https://hono.dev) on [Cloudflare Workers](https://workers.cloudflare.com)                                                           |
| Validation | [Zod Mini](https://zod.dev/packages/mini), compiled at build time by [zod-compiler](https://github.com/gajus/zod-compiler)                 |
| API docs   | [OpenAPI](https://www.openapis.org) via [hono-openapi](https://github.com/rhinobase/hono-openapi), shown with [Scalar](https://scalar.com) |
| Email      | [Resend](https://resend.com)                                                                                                               |
| Tooling    | [Bun](https://bun.sh), [Vite](https://vite.dev), [Biome](https://biomejs.dev)                                                              |

## License

[MIT](LICENSE)
