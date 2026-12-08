import Component from '@glimmer/component';

import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import type Store from '@ember-data/store';
import { task } from 'ember-concurrency';

import type SessionModel from 'frontend-burgernabije-besluitendatabank/models/session';
import {
  documentTypeOfUri,
  validationToolLink,
  type ValidationToolDocumentType,
} from 'frontend-burgernabije-besluitendatabank/utils/validation-tool';

interface Signature {
  Args: { session: SessionModel };
}

type Tab = {
  key: string;
  label: ValidationToolDocumentType;
  issueCount: number;
};

const TABS: Tab[] = [
  { key: 'agenda', label: 'Agenda', issueCount: 2 },
  { key: 'besluitenlijst', label: 'Besluitenlijst', issueCount: 0 },
  { key: 'notulen', label: 'Notulen', issueCount: 1 },
];

export default class SessionValidationIssues extends Component<Signature> {
  @service declare store: Store;

  tabs = TABS;

  @tracked activeTab = 'agenda';

  constructor(owner: unknown, args: Signature['Args']) {
    super(owner, args);
    this.loadDocumentsTask.perform();
  }

  loadDocumentsTask = task(async () => {
    const documents = new Map<ValidationToolDocumentType, string>();
    const { id } = this.args.session;
    if (!id) {
      return documents;
    }

    const [report] = (
      await this.store.query('report', {
        filter: { session: { ':id:': id } },
        include: 'validationresults',
        sort: '-created',
        page: { size: 1 },
      })
    ).slice();

    if (!report) {
      return documents;
    }

    const validationresults = await report.validationresults;
    for (const result of validationresults.slice()) {
      const value = result.value;
      if (typeof value !== 'string' || !value.startsWith('http')) {
        continue;
      }
      const type = documentTypeOfUri(value);
      if (type && !documents.has(type)) {
        documents.set(type, value);
      }
    }
    return documents;
  });

  get activeTabData() {
    return TABS.find((candidate) => candidate.key === this.activeTab);
  }

  get activeTabLabel() {
    return this.activeTabData?.label ?? '';
  }

  get validationToolLink() {
    const type = this.activeTabData?.label;
    const documentUri = type && this.loadDocumentsTask.last?.value?.get(type);
    return type && documentUri
      ? validationToolLink(type, documentUri)
      : undefined;
  }

  get issueCount() {
    return TABS.reduce((total, tab) => {
      return total + tab.issueCount;
    }, 0);
  }

  @action
  selectTab(key: string) {
    this.activeTab = key;
  }
}
