// Stands in for the browser's cookies. In its own file because both the
// next/headers mock and the helpers need it, and the helpers import that mock.
export const cookieJar = new Map<string, string>()
