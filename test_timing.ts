import { timingSafeEqual } from "crypto";

const a = Buffer.from("a");
const b = Buffer.from("b");
const c = Buffer.from("abc");

console.log(timingSafeEqual(a, b));
try {
  console.log(timingSafeEqual(a, c));
} catch (e) {
  console.log("Error as expected for different lengths");
}
