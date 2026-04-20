// Empty module for Turbopack resolveAlias
// Used to replace Node.js built-in modules (fs, net, tls) in browser/client builds
// These modules are imported by some dependencies at top level but only used server-side
export default {}
