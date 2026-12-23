import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

const css = `
:root{color-scheme:light dark}
body{font:15px/1.5 system-ui,sans-serif;max-width:860px;margin:32px auto;padding:0 16px}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #8884;padding:6px 8px;text-align:left;vertical-align:top}
textarea,select{width:100%;font:inherit;padding:6px;margin:4px 0}button{font:inherit;padding:6px 14px;margin-right:8px}
.box{border:1px solid #8886;border-radius:8px;padding:12px 16px;margin:16px 0}
.mono{font-family:ui-monospace,monospace;font-size:13px;word-break:break-word}
`;

export default function Root() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Refund agent with approval</title>
        <Meta />
        <Links />
        <style>{css}</style>
      </head>
      <body>
        <Outlet />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
