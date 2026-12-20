import { z } from "zod";

// Bound the encoded input before decoding. A format check is not a malware scan.
export const documentData = z
  .string()
  .max(4_200_000)
  .refine((value) => {
    if (value.length > 4_200_000) return false;
    const comma = value.indexOf(",");
    const mime = value.slice(0, comma);
    if (
      ![
        "data:image/png;base64",
        "data:image/jpeg;base64",
        "data:application/pdf;base64",
      ].includes(mime)
    )
      return false;
    const encoded = value.slice(comma + 1);
    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length < 12 || bytes.toString("base64") !== encoded) return false;
    if (mime === "data:image/png;base64") {
      return (
        bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
        bytes.subarray(12, 16).toString("latin1") === "IHDR" &&
        bytes.subarray(-8, -4).toString("latin1") === "IEND"
      );
    }
    if (mime === "data:image/jpeg;base64") {
      return (
        bytes.readUInt16BE(0) === 0xffd8 &&
        bytes[2] === 0xff &&
        bytes.readUInt16BE(bytes.length - 2) === 0xffd9
      );
    }
    return (
      bytes.subarray(0, 5).toString("latin1") === "%PDF-" &&
      bytes.subarray(-1024).includes("%%EOF")
    );
  }, "Choose a valid PNG, JPEG or PDF file.");

export const imageData = documentData.refine(
  (value) => value.startsWith("data:image/"),
  "An image is required",
);
