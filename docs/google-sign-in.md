# Google sign-in: the set-up at Google

What "Sign in with Google" needs outside the code. Decisions are in [product.md](../product.md).
Google has no API or CLI for this kind of client, so it's done in the
[console](https://console.cloud.google.com/auth/overview?project=aljorhythm-tack), in the project
`aljorhythm-tack` (named "tack").

| Where       | What                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Branding    | App name tack, home page `https://tack.vercel.app`, authorised domain `tack.vercel.app`. Privacy policy: `/privacy`, not linked yet                          |
| Audience    | External, in **Testing**: only the listed test users can sign in ([to publish](../todo/publish-google-app.md))                                               |
| Data access | `openid`, `userinfo.email`, `userinfo.profile`                                                                                                               |
| Clients     | Web application "tack", redirect urls `https://tack.vercel.app/api/auth/callback/google` and `http://localhost:3100/api/auth/callback/google`, exactly these |

## The client's id and secret

They live in Doppler `tack/prd`. The owner sets them; each command asks for the value without
showing it:

```bash
tack-doppler prd secrets set GOOGLE_CLIENT_ID --silent
tack-doppler prd secrets set GOOGLE_CLIENT_SECRET --silent
```

`prod-deploy.yml` passes them to the deployment, so a new value takes effect at the next deploy. The
button shows only where both are set. Previews have neither: Google needs exact redirect urls, and
theirs change. For the real Google on localhost, put both in `tack/dev` and start the app with
`tack-doppler dev run -- zsh -c 'source commands.sh && tack-start'`.
