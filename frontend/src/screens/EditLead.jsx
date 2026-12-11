'use client'
import { useEffect, useState } from 'react'
import { leadHref, useNavigate, useSearchParams } from '@/lib/router'
import toast from 'react-hot-toast'
import { api, haptic } from '@/lib/api'
import LeadForm from '@/components/LeadForm'
import PageHeader from '@/components/PageHeader'
import Spinner from '@/components/Spinner'

export default function EditLead() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const navigate = useNavigate()
  const [lead, setLead] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/leads/${id}`)
      .then((d) => (d.canEdit ? setLead(d.lead) : setError('You can only edit your own leads')))
      .catch((e) => setError(e.message))
  }, [id])

  async function save(form) {
    try {
      await api(`/leads/${id}`, { method: 'PUT', body: form })
      haptic(25)
      toast.success('Lead updated')
      navigate(leadHref(id), { replace: true })
    } catch (err) {
      toast.error(err.message)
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
          initial={{
            ownerName: lead.ownerName,
            phone: lead.phone,
            address: lead.address,
            area: lead.area || '',
            status: lead.status,
            remarks: lead.remarks || '',
            photos: lead.photos || [],
          }}
        />
      )}
    </div>
  )
}
