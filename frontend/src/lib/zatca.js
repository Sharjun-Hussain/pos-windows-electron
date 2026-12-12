export function generateZatcaQr(sellerName, vatRegistration, timestamp, totalWithVat, totalVat) {
  const toBuffer = (tag, val) => {
    const valueStr = String(val || "");
    const encoder = new TextEncoder();
    const valueBytes = encoder.encode(valueStr);
    const tagBuffer = new Uint8Array([tag]);
    const lenBuffer = new Uint8Array([valueBytes.length]);
    return new Uint8Array([...tagBuffer, ...lenBuffer, ...valueBytes]);
  };

  const bufs = [
    toBuffer(1, sellerName),
    toBuffer(2, vatRegistration),
    toBuffer(3, timestamp),
    toBuffer(4, totalWithVat),
    toBuffer(5, totalVat)
  ];

  const totalLength = bufs.reduce((acc, buf) => acc + buf.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const buf of bufs) {
    result.set(buf, offset);
    offset += buf.length;
  }

  // Convert Uint8Array to base64 safely in browser
  let binary = "";
  for (let i = 0; i < result.byteLength; i++) {
    binary += String.fromCharCode(result[i]);
  }
  return btoa(binary);
}
