
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FilePlus2,
  Search,
  Upload,
  ReceiptText,
  ArrowRight,
} from 'lucide-react'

import Button from '../../components/ui/Button'
import Navbar from '../../components/layout/Navbar'
import SectionHeading from '../../components/ui/SectionHeading'
import Accordion from '../../components/ui/Accordion'
import NoticeCard from '../../components/public/NoticeCard'
import ProcessSteps from '../../components/public/ProcessSteps'
import ContactInfo from '../../components/public/ContactInfo'

import { APP_CONFIG } from '../../constants/config'
import { PATHS } from '../../constants/routes'
import { noticeService } from '../../services/noticeService'
import { useLiveData } from '../../hooks/useLiveData'
import { faqs } from '../../mockData/faqs'
import { processStages } from '../../mockData/processStages'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../i18n/I18nContext'

const howItWorks = [
  {
    icon: FilePlus2,
    title: 'Apply online',
    text: 'Choose a document and complete the application form.',
  },
  {
    icon: Upload,
    title: 'Upload supporting files',
    text: 'Attach the files required for your request.',
  },
  {
    icon: Search,
    title: 'Track progress',
    text: 'Follow review and approval status at any time.',
  },
]

// Proposed fees for demonstration.
// These are not official PUST fees.
const feeCategories = [
  {
    title: 'Academic Documents',
    titleBn: 'একাডেমিক ডকুমেন্ট',
    services: [
      { name: 'Academic Transcript', fee: 1000 },
      { name: 'Duplicate Certificate', fee: 1500 },
      { name: 'Duplicate Marksheet', fee: 1200 },
      { name: 'Marksheet', fee: 700 },
    ],
  },
  {
    title: 'Student Certificates',
    titleBn: 'শিক্ষার্থী সনদ',
    services: [
      { name: 'Appeared Certificate', fee: 500 },
      { name: 'Character Certificate', fee: 500 },
      { name: 'Enrollment Certificate', fee: 600 },
      { name: 'Medium of Instruction Certificate', fee: 800 },
    ],
  },
  {
    title: 'Special Services',
    titleBn: 'বিশেষ সেবা',
    services: [
      { name: 'Certificate Attestation', fee: 700 },
      { name: 'Certificate Verification', fee: 800 },
      { name: 'Document Correction', fee: 1200 },
      { name: 'Migration Certificate', fee: 1000 },
    ],
  },
  {
    title: 'Document Management',
    titleBn: 'ডকুমেন্ট ব্যবস্থাপনা',
    services: [
      { name: 'Departmental Clearance', fee: 500 },
      {
        name: 'Return of Deposited Original Documents',
        fee: 500,
      },
      { name: 'Security Deposit Refund', fee: 500 },
    ],
  },
]

function QuickTrack() {
  const { t } = useI18n()
  const [id, setId] = useState('')
  const navigate = useNavigate()

  const submit = (e) => {
    e.preventDefault()

    navigate(
      id.trim()
        ? `${PATHS.track}?id=${encodeURIComponent(id.trim())}`
        : PATHS.track
    )
  }

  return (
    <form
      onSubmit={submit}
      className="border border-brand-500 bg-brand-900 p-4"
    >
      <label
        htmlFor="quick-id"
        className="mb-1 block text-sm font-medium text-white"
      >
        {t('Already applied? Enter your Application ID')}
      </label>

      <div className="flex gap-2">
        <input
          id="quick-id"
          value={id}
          onChange={(e) => setId(e.target.value)}
          placeholder={t('Application ID')}
          className="field-input min-w-0 flex-1"
        />

        <Button type="submit" variant="secondary">
          {t('Track')}
        </Button>
      </div>
    </form>
  )
}

function DocumentFeesSection() {
  const { t } = useI18n()

  return (
    <section
      aria-labelledby="document-fees"
      className="scroll-mt-20"
    >
      {/* Section Heading */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-2 flex items-center gap-2 text-brand-700">
            <ReceiptText className="h-5 w-5" />

            <span className="text-sm font-semibold">
              {t('Application Charges')}
            </span>
          </div>

          <h2 id="document-fees" className="text-xl sm:text-2xl">
            {t('Service Fees')}
          </h2>

          <p className="mt-2 text-sm text-muted">
            {t('Proposed fees for available academic and student services.')}
          </p>
        </div>

        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          {t('Proposed Fees')}
        </span>
      </div>

      {/* Fee Categories */}
      <div className="grid gap-5 md:grid-cols-2">
        {feeCategories.map((category) => (
          <div
            key={category.title}
            className="overflow-hidden rounded-lg border border-line bg-white"
          >
            {/* Category Title */}
            <div className="border-b border-line bg-brand-50 px-4 py-4">
              <h3 className="font-semibold text-brand-900">
                {t(category.title)}
              </h3>

              <p className="mt-1 text-sm text-brand-700">
                {category.titleBn}
              </p>
            </div>

            {/* Service Fee List */}
            <div className="divide-y divide-line">
              {category.services.map((service) => (
                <div
                  key={service.name}
                  className="flex items-center justify-between gap-3 px-4 py-4 transition hover:bg-surface"
                >
                  <span className="min-w-0 text-sm font-medium text-ink">
                    {t(service.name)}
                  </span>

                  <span className="shrink-0 rounded-md bg-brand-50 px-3 py-2 text-sm font-bold text-brand-700">
                    ৳{service.fee.toLocaleString('en-BD')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* View Services Link */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {t('Fees are proposed estimates and subject to university approval.')}
        </p>

        <Link
          to={PATHS.services}
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"
        >
          {t('View available services')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  )
}

export default function HomePage() {
  const { t, n } = useI18n()

  useDocumentTitle()

  const notices = useLiveData(noticeService.listPublished)

  return (
    <div className="space-y-16">

      {/* Hero Section */}
      <section
        className="-mx-4 bg-brand-800 px-4 py-10 text-white sm:-mx-6 sm:px-6 sm:py-14"
        aria-labelledby="hero"
      >
        <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">

          <div>
            <p lang="bn" className="mb-2 text-brand-200">
              অনলাইন সার্টিফিকেট ও ডকুমেন্ট সার্ভিস পোর্টাল
            </p>

            <h1 id="hero" className="text-3xl !text-white sm:text-4xl">
              {t(APP_CONFIG.portalName)}
            </h1>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                to={PATHS.services}
                size="lg"
                className="!bg-white !text-brand-800 hover:!bg-brand-50"
              >
                {t('Apply Now')}
              </Button>

              <Button
                to={PATHS.track}
                size="lg"
                variant="outline"
                className="!border-white !text-white hover:!bg-brand-700"
              >
                {t('Track Application')}
              </Button>
            </div>
          </div>

          <QuickTrack />

        </div>
      </section>

      {/* Navbar below Hero */}
      <div className="-mt-16">
        <Navbar />
      </div>

      {/* Document Fees */}
      <DocumentFeesSection />

      {/* How it works */}
      <section aria-labelledby="how">
        <SectionHeading
          id="how"
          title={t('How it works')}
        />

        <ol className="grid gap-4 md:grid-cols-3">
          {howItWorks.map(({ icon: Icon, title, text }, i) => (
            <li
              key={title}
              className="flex gap-3 border border-line p-4"
            >
              <Icon
                className="mt-1 h-5 w-5 shrink-0 text-brand-700"
                aria-hidden="true"
              />

              <div>
                <h3 className="text-base">
                  {n(i + 1)}. {t(title)}
                </h3>

                <p className="mt-1 text-sm text-muted">
                  {t(text)}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-3 text-sm">
          <Link
            to={PATHS.guide}
            className="font-medium text-brand-700 hover:underline"
          >
            {t('Read the full application guidelines')}
          </Link>
        </p>
      </section>

      {/* Application Process */}
      <section aria-labelledby="process">
        <SectionHeading
          id="process"
          title={t('Application process')}
          description={t('Every application passes through these stages.')}
          linkTo={PATHS.process}
          linkLabel="Process details"
        />

        <ProcessSteps stages={processStages} />
      </section>

      {/* Notices */}
      <section aria-labelledby="notices">
        <SectionHeading
          id="notices"
          title={t('Latest notices')}
          linkTo={PATHS.notices}
          linkLabel="All notices"
        />

        <div className="grid gap-4 md:grid-cols-3">
          {notices.length === 0 && (
            <p className="text-sm text-muted">
              {t('No notices have been published yet.')}
            </p>
          )}

          {notices.slice(0, 3).map((notice) => (
            <NoticeCard
              key={notice.id}
              notice={notice}
              compact
            />
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq">
        <SectionHeading
          id="faq"
          title={t('Frequently asked questions')}
          linkTo={PATHS.faq}
          linkLabel="All questions"
        />

        <Accordion items={faqs.slice(0, 4)} />
      </section>

      {/* Contact */}
      <section
        aria-labelledby="contact"
        className="grid gap-6 border border-line bg-surface p-6 md:grid-cols-2"
      >
        <div>
          <SectionHeading
            id="contact"
            title={t('Contact')}
            description={t('Need help with an application or the portal?')}
          />

          <Button to={PATHS.contact} variant="outline">
            {t('Contact us')}
          </Button>
        </div>

        <ContactInfo />
      </section>

    </div>
  )
}
