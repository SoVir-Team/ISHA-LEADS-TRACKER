'use client'
import { useEffect, useState } from 'react'
import { leadHref, useNavigate, useSearchParams } from '@/lib/router'
import toast from 'react-hot-toast'
import { api, haptic } from '@/lib/api'
import { showSaveError } from '@/lib/saveError'
import LeadForm from '@/components/LeadForm'
import PageHeader from '@/components/PageHeader'
import Spinner from '@/components/Spinner'

export default function EditLead() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const navigate = useNavigate()
  const [data, setData] = useState(null) // the whole /leads/:id response
  const lead = data?.lead
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/leads/${id}`)
      .then((d) => (d.canEdit ? setData(d) : setError("This lead can't be edited")))
      .catch((e) => setError(e.message))
  }, [id])

  async function save(form) {
    try {
      await api(`/leads/${id}`, { method: 'PUT', body: form })
      haptic(25)
      toast.success('Lead updated')
      navigate(leadHref(id), { replace: true })
    } catch (err) {
      showSaveError(err, navigate)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Edit Lead" subtitle={lead?.ownerName} back={leadHref(id)} />
      {error ? (
        <p className="card p-6 text-center font-semibold text-bad">{error}</p>
      ) : !lead ? (
        <Spinner />
      ) : (
        <LeadForm
          submitLabel="Save changes"
          onSubmit={save}
          draftKey={id}
          lockedPhotoIds={data.canRemovePhotos ? undefined : (lead.photos || []).map((p) => p.publicId)}
          initial={{
            ownerName: lead.ownerName,
            phone: lead.phone,
            address: lead.address,
            area: lead.area || '',
            status: lead.status,
            remarks: lead.remarks || '',
            photos: lead.photos || [],
            location: lead.location || null,
          }}
        />
      )}
    </div>
  )
}
