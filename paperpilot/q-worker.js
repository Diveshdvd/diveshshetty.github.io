importScripts("./qpdf.js");
onmessage = async ({ data: { file, task, password, owner } }) => {
  try {
    const engine = await Module({ print() {}, printErr() {} });
    engine.FS.writeFile("in.pdf", new Uint8Array(await file.arrayBuffer()));
    const options =
      task === "protect"
        ? ["--encrypt", password, owner, "256", "--"]
        : task === "unlock"
          ? ["--password=" + password, "--decrypt"]
          : task === "compress"
            ? [
                "--object-streams=generate",
                "--recompress-flate",
                "--compression-level=9",
                "--optimize-images",
              ]
            : ["--object-streams=generate"];
    const status = engine.callMain([...options, "in.pdf", "out.pdf"]);
    if (status !== 0 && status !== 3) throw Error();
    const result = engine.FS.readFile("out.pdf");
    postMessage({ result }, [result.buffer]);
  } catch {
    postMessage({
      error:
        "This PDF could not be rewritten. Check its password and structure.",
    });
  }
};
