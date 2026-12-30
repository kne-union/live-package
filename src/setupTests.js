/** jsdom 缺少 TextEncoder/TextDecoder，SWC 编译器与源码定位依赖它们 */
const { TextDecoder, TextEncoder } = require('util');

if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = TextDecoder;
}
if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = TextEncoder;
}
