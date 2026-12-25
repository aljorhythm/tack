// The app in the background for local use, run with pm2 (tack-up / tack-pause / tack-down): the
// production build on the local MongoDB, as tack-start runs it in the foreground. The name starts
// with tack- so `pm2 ls` shows whose it is.
const port = process.env.PORT || 3100;

module.exports = {
    apps: [
        {
            name: "tack-app",
            cwd: __dirname,
            script: "scripts/with-dev-db.mjs",
            args: `next start -p ${port}`,
            interpreter: process.execPath, // this Node (.nvmrc), not pm2's own
            autorestart: false, // a server that crashes stays down, so it's noticed
        },
    ],
};
