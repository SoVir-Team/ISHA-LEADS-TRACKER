'use client'
import { useNavigate } from '@/lib/router'
import toast from 'react-hot-toast'
import { api, haptic } from '@/lib/api'
import { showSaveError } from '@/lib/saveError'
import LeadForm from '@/components/LeadForm'
import PageHeader from '@/components/PageHeader'

export default function CreateLead() {
  const navigate = useNavigate()

  async function create(form) {
    try {
      await api('/leads', { method: 'POST', body: form })
      haptic(25)
      toast.success('Lead created successfully')
      navigate('/', { replace: true })
    } catch (err) {
      showSaveError(err, navigate)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="New Lead" subtitle="Record the site visit details" back="/" />
      <LeadForm submitLabel="Save lead" onSubmit={create} draftKey="new" />
    </div>
  )
}
