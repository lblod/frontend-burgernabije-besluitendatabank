import config from 'frontend-burgernabije-besluitendatabank/config/environment';

// The document types the validation tool accepts as `documentType`.
export type ValidationToolDocumentType =
  | 'Agenda'
  | 'Besluitenlijst'
  | 'Notulen';

const DEFAULT_VALIDATION_TOOL_URL = 'https://validatietool.lblod.info';

export function validationToolBaseUrl(): string {
  const url = config.validationTool?.url;
  const base = url && !url.startsWith('{{') ? url : DEFAULT_VALIDATION_TOOL_URL;
  return base.replace(/\/+$/, '');
}

export function validationToolLink(
  documentType: ValidationToolDocumentType,
  documentUri: string,
): string {
  const url = documentUri.split('#')[0] ?? documentUri;
  const params = new URLSearchParams({ documentType, url });
  return `${validationToolBaseUrl()}/validation-results?${params.toString()}`;
}

export function documentTypeOfUri(
  uri: string,
): ValidationToolDocumentType | undefined {
  const path = uri.toLowerCase();
  if (path.includes('besluitenlijst')) return 'Besluitenlijst';
  if (path.includes('notule')) return 'Notulen';
  if (path.includes('agenda')) return 'Agenda';
  return undefined;
}
