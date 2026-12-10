import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api } from '../api'
import LeadForm from '../components/LeadForm'
import PageHeader from '../components/PageHeader'

export default function CreateLead() {
  const navigate = useNavigate()

  async function create(form) {
    try {
      await api('/leads', { method: 'POST', body: form })
      toast.success('Lead created successfully')
      navigate('/', { replace: true })
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Create Lead" subtitle="Fill in the site visit details" back="/" />
      <LeadForm submitLabel="Submit lead" onSubmit={create} />
    </div>
  )
}
