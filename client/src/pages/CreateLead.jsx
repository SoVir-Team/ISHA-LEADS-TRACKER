import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, haptic } from '../api'
import LeadForm from '../components/LeadForm'
import PageHeader from '../components/PageHeader'

export default function CreateLead() {
  const navigate = useNavigate()

  async function create(form) {
    try {
      await api('/leads', { method: 'POST', body: form })
      haptic(25)
      toast.success('Lead created successfully')
      navigate('/', { replace: true, viewTransition: true })
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="New Lead" subtitle="Record the site visit details" back="/" />
      <LeadForm submitLabel="Save lead" onSubmit={create} />
    </div>
  )
}
