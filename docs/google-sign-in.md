# Google sign-in: the set-up at Google

What "Sign in with Google" needs outside the code. Decisions are in [product.md](../product.md).
Google has no API or CLI for this kind of client, so it's done in the
[console](https://console.cloud.google.com/auth/overview?project=aljorhythm-tack), in the project
`aljorhythm-tack` (named "tack").

| Where       | What                                                                                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branding    | App name tack, home page `https://tack.vercel.app`, authorised domain `tack.vercel.app`. privacy policy `https://tack.vercel.app/privacy`. No logo: one would need Google to verify the app |
| Audience    | External, **In production** since 2026-12-21: anyone with a Google account can sign in. No review was needed (only the basic scopes)                                                        |
| Data access | `openid`, `userinfo.email`, `userinfo.profile`                                                                                                                                              |
| Clients     | Web application "tack", redirect urls `https://tack.vercel.app/api/auth/callback/google` and `http://localhost:3100/api/auth/callback/google`, exactly these                                |

## The client's id and secret

They live in Doppler `tack/prd`. The owner sets them; each command asks for the value without
showing it:

```bash
tack-doppler prd secrets set GOOGLE_CLIENT_ID --silent
tack-doppler prd secrets set GOOGLE_CLIENT_SECRET --silent
```

Prod reads its own copies from Railway's variables ([railway.md](railway.md)): change them there
too. The button shows only where both are set. Previews have neither: Google needs exact redirect
urls, and theirs change. For the real Google on localhost, put both in `tack/dev` and start the app
with `tack-doppler dev run -- zsh -c 'source commands.sh && tack-start'`.
