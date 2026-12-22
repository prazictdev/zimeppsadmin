export const useS3Upload = () => {
  const client = useSanctumClient()

  const presignAndUpload = async (file, folder) => {
    const contentType = file.type || 'application/octet-stream'
    let presignRes
    try {
      presignRes = await client('/api/v1/uploads/presign', {
        method: 'POST',
        body: {
          folder,
          filename: file.name,
          content_type: contentType,
        },
      })
    } catch (err) {
      const status = err?.response?.status ?? err?.statusCode
      const error = err?.data?.message ?? err?.response?._data?.message ??
        (status === 403 ? 'Permission to start the S3 upload was denied (403).' : 'Could not request an S3 upload URL.')
      return { ok: false, key: null, error }
    }

    const { presigned_url: presignedUrl, key } = presignRes?.data ?? {}
    if (!presignedUrl || !key || presignRes.status === false) {
      return { ok: false, key: null, error: 'The API did not return an S3 upload URL and key.' }
    }

    try {
      const uploadRes = await fetch(presignedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
      })

      if (!uploadRes.ok) {
        return { ok: false, key: null, error: `S3 upload failed (${uploadRes.status}).` }
      }

      return { ok: true, key, error: null }
    } catch {
      return { ok: false, key: null, error: 'The browser could not complete the S3 upload. Check the connection and S3 CORS settings.' }
    }
  }

  return { presignAndUpload }
}
