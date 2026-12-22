import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { BlockList, isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";

const address = process.argv[2];
const network = Object.values(networkInterfaces())
  .flat()
  .find((entry) => entry.address === address && entry.cidr);
if (
  !network ||
  !isIPv4(address) ||
  !/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(address)
) {
  throw new Error("Pass the computer's private LAN IPv4 address.");
}

const clients = new BlockList();
clients.addSubnet(address, Number(network.cidr.split("/")[1]));
const page = await readFile(new URL("./dist/Portfolio-Scroll.html", import.meta.url));
const path = "/" + randomBytes(12).toString("base64url");
const server = createServer((request, response) => {
  if (
    !clients.check(request.socket.remoteAddress) ||
    request.headers.host !== address + ":" + server.address().port ||
    request.url !== path ||
    !["GET", "HEAD"].includes(request.method)
  ) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": page.length,
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
  });
  response.end(page);
});
server.listen(0, address, () => {
  console.log(`http://${address}:${server.address().port}${path}`);
  setTimeout(() => server.close(), 2 * 60 * 60 * 1000).unref();
});
