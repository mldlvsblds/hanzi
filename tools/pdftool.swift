// Render PDF pages to JPEG or dump their text layer (macOS, PDFKit).
// swiftc -O tools/pdftool.swift -o /tmp/pdftool
// pdftool <file.pdf> text|img|count <from> <to> [outdir] [scale]
import PDFKit
import AppKit
let a = CommandLine.arguments
guard let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else { print("cannot open"); exit(1) }
if a[2] == "count" { print(doc.pageCount); exit(0) }
let from = Int(a[3])!, to = min(Int(a[4])!, doc.pageCount)
let scale = a.count > 6 ? CGFloat(Double(a[6])!) : 1.4
for i in from...to {
  let p = doc.page(at: i-1)!
  if a[2] == "text" { print("=== PAGE \(i) ==="); print(p.string ?? "") ; continue }
  let r = p.bounds(for: .mediaBox)
  let img = NSImage(size: NSSize(width: r.width*scale, height: r.height*scale))
  img.lockFocus(); NSColor.white.set(); NSRect(x:0,y:0,width:r.width*scale,height:r.height*scale).fill()
  let ctx = NSGraphicsContext.current!.cgContext; ctx.scaleBy(x: scale, y: scale); p.draw(with: .mediaBox, to: ctx); img.unlockFocus()
  let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
  try! rep.representation(using: .jpeg, properties: [.compressionFactor: 0.6])!.write(to: URL(fileURLWithPath: "\(a[5])/p\(i).jpg"))
}
