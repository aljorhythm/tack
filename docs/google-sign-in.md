# Google sign-in: the set-up at Google

What "Sign in with Google" needs outside the code. Decisions are in [product.md](../product.md).
Google has no API or CLI for this kind of client, so it's done in the
[console](https://console.cloud.google.com/auth/overview?project=aljorhythm-tack), in the project
`aljorhythm-tack` (named "tack").

| Where        | What                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branding     | App name tagpin, home page `https://tagpin.app`, privacy policy `https://tagpin.app/privacy` (all three since 2027-01-02), authorised domains `tagpin.app`, `tack-production.up.railway.app` and `tack.vercel.app` (until Vercel goes). No logo: one would need Google to verify the app                                                                                                                                  |
| Verification | Not yet: Google shows people the domain, not the name, until the branding is verified. Tried on 2027-01-02 and refused for one reason, that the home page wasn't registered to the owner. It is since that day, in Search Console ([railway.md](railway.md#the-domain-tagpinapp-2027-01-02)). Google asks for 24 hours before trying again                                                                                |
| Audience     | External, **In production** since 2026-12-21: anyone with a Google account can sign in. No review was needed (only the basic scopes)                                                                                                                                                                                                                                                                                      |
| Data access  | `openid`, `userinfo.email`, `userinfo.profile`                                                                                                                                                                                                                                                                                                                                                                            |
| Clients      | Web application "tagpin", redirect urls `https://tagpin.app/api/auth/callback/google` (added 2027-01-02), `https://tack-production.up.railway.app/api/auth/callback/google` (the old address, which still works), `http://localhost:3100/api/auth/callback/google` and `https://tack.vercel.app/api/auth/callback/google` (until Vercel goes), exactly these. Saving a redirect url adds its domain to Branding by itself |

## The client's id and secret

They live in Doppler `tack/prd`. The owner sets them; each command asks for the value without
showing it:

```bash
tagpin-doppler prd secrets set GOOGLE_CLIENT_ID --silent
tagpin-doppler prd secrets set GOOGLE_CLIENT_SECRET --silent
```

Prod reads its own copies from Railway's variables ([railway.md](railway.md)): change them there
too. The button shows only where both are set. Previews have neither: Google needs exact redirect
urls, and theirs change. For the real Google on localhost, put both in `tack/dev` and start the app
with `tagpin-doppler dev run -- zsh -c 'source commands.sh && tagpin-start'`.
