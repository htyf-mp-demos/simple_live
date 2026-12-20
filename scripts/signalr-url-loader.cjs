/** Keep the complete URL implementation lexical to SignalR; never replace host globals. */
module.exports = function signalRURLLoader(source) {
  return "const { URL, URLSearchParams } = require('react-native-url-polyfill/js/URL');\n" + source;
};
