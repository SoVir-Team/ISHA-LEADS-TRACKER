import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fillName, whatsappHref, forLead } from './templates.js'

test('{name} becomes the client\'s name, however it was typed', () => {
  assert.equal(fillName('Hello {name}, and { Name } again', ' Suresh Kumar '), 'Hello Suresh Kumar, and Suresh Kumar again')
  assert.equal(fillName('No name here', 'Suresh'), 'No name here')
})

test('the link opens the client\'s chat with the text ready, nothing lost on the way', () => {
  const text = 'Hello Suresh,\n\nPrice: ₹40,000 & up #1 offer 🙏\nಧನ್ಯವಾದಗಳು? 100%'
  const href = whatsappHref('9876543210', text)
  const url = new URL(href)
  assert.equal(url.origin + url.pathname, 'https://wa.me/919876543210')
  assert.equal(url.searchParams.get('text'), text)
  assert.deepEqual([...url.searchParams.keys()], ['text'])
})

test('a custom message opens an empty chat, like before', () => {
  assert.equal(whatsappHref('9876543210'), 'https://wa.me/919876543210')
  assert.equal(whatsappHref('9876543210', ''), 'https://wa.me/919876543210')
})

test('messages for the lead\'s status come first and are marked, the rest keep their order', () => {
  const t = (title, status = '') => ({ _id: title, title, status })
  const list = [t('Intro'), t('FU2', '2nd Follow-up'), t('Thanks', 'Completed'), t('FU2 short', '2nd Follow-up')]
  assert.deepEqual(forLead(list, '2nd Follow-up').map((x) => [x.title, x.suggested]), [
    ['FU2', true], ['FU2 short', true], ['Intro', false], ['Thanks', false],
  ])
  assert.deepEqual(forLead(list, 'Interested').map((x) => x.title), ['Intro', 'FU2', 'Thanks', 'FU2 short'])
})
