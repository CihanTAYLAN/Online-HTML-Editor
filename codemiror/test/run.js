#!/usr/bin/env node

var lint = require("./lint");

var fs = require('fs'), path = require('path');

var mimeTypes = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".gif": "image/gif", ".jpg": "image/jpeg", ".woff": "font/woff", ".woff2": "font/woff2"
};

var server = require('http').createServer(function (req, res) {
  var urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";
  fs.readFile(path.join(process.cwd(), urlPath), function (err, data) {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    res.setHeader("Content-Type", mimeTypes[path.extname(urlPath)] || "application/octet-stream");
    res.end(data);
  });
}).addListener('error', function (err) {
  throw err;
}).listen(3000,(async () => {
  const puppeteer = require('puppeteer');
  const browser = await puppeteer.launch({args: ["--no-sandbox", "--disable-setuid-sandbox"]})
  const page = await browser.newPage()
  page.on('console', msg => console.log("console:", msg.text()))
  page.on('dialog', async dialog => {
    console.log(dialog.message())
    await dialog.dismiss()
  })
  page.evaluateOnNewDocument(() => window.automatedTests = true)
  await page.goto('http://localhost:3000/test/index.html#' + (process.argv[2] || ""))
  while(1) {
    if (await page.evaluate(() => window.done)) break
    await sleep(200)
  }
  let [failed, errors] = await page.evaluate(() => [window.failed, window.errored])
  for (let error of errors) console.log(error)
  console.log(await page.evaluate(() => document.getElementById('output').innerText + "\n" +
                                          document.getElementById('status').innerText))
  process.exit(failed > 0 || errors.length || !lint.ok ? 1 : 0)
  await browser.close()
})())

function sleep(n) { return new Promise(acc => setTimeout(acc, n)) }
