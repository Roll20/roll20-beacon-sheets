// The reference sheets decode pageName. A name containing '%' makes decoding throw, and
// then the raw value is the name.
export const decodeName = (value) => {
  const text = String(value ?? '')
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}
