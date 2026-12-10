import { NextRequest, NextResponse } from 'next/server'
import { v2 as cloudinary } from 'cloudinary'

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File

    const buffer = Buffer.from(await file.arrayBuffer())
    console.log("Uploading:", file.type, "size:", (file.size / 1024).toFixed(1), "KB")

    // Upload buffer directly — no base64 overhead
    const result = await new Promise<any>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'evidence',
          resource_type: 'auto',
          // Auto-optimize: compress, strip metadata, auto format
          transformation: [
            { quality: 'auto:good', fetch_format: 'auto' },
          ],
        },
        (error, result) => (error ? reject(error) : resolve(result))
      )
      stream.end(buffer)
    })

    console.log("Uploaded:", result.secure_url)
    return NextResponse.json({ url: result.secure_url })
  } catch (err: any) {
    console.log("Cloudinary error:", err.message, err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}