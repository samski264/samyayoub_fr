/** Turns a .glsl file into an ES module whose default export is the source. */
module.exports = function glslLoader(source) {
  return `export default ${JSON.stringify(source)};`;
};
