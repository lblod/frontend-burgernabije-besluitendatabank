import Route from '@ember/routing/route';

import { service } from '@ember/service';
import QueryParameterKeys from 'frontend-burgernabije-besluitendatabank/constants/query-parameter-keys';
import type Store from '@ember-data/store';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';
import type CurrentSessionService from 'frontend-burgernabije-besluitendatabank/services/current-session';
import type MunicipalityListService from 'frontend-burgernabije-besluitendatabank/services/municipality-list';
import type ProvinceListService from 'frontend-burgernabije-besluitendatabank/services/province-list';
import type GoverningBodyClassificationCodeModel from 'frontend-burgernabije-besluitendatabank/models/governing-body-classification-code';
import type ReportModel from 'frontend-burgernabije-besluitendatabank/models/report';
import type SessionModel from 'frontend-burgernabije-besluitendatabank/models/session';
import type ValidationReportsController from 'frontend-burgernabije-besluitendatabank/controllers/validation-reports';
import type { AdapterPopulatedRecordArrayWithMeta } from 'frontend-burgernabije-besluitendatabank/utils/ember-data';
import { deserializeLabels } from 'frontend-burgernabije-besluitendatabank/utils/query-params';

type ValidationReportsParams = {
  municipalityLabels?: string;
  provinceLabels?: string;
  governingBodyClassifications?: string;
  sort?: string;
  page?: number;
  itemsPerPage?: number;
};

type Filter = Record<string, unknown>;

export type ReportRow = {
  report: ReportModel;
  session: SessionModel | null;
};

// AuDataTable reads `length` for the rows on screen and `meta.count` for the
// total, so the rows are handed over as an array carrying that meta.
export type ValidationReportsModel = ReportRow[] & {
  meta?: { count?: number };
};

export default class ValidationReportsRoute extends Route<
  ValidationReportsModel,
  ValidationReportsParams
> {
  @service declare store: Store;
  @service declare router: RouterService;
  @service declare currentSession: CurrentSessionService;
  @service declare municipalityList: MunicipalityListService;
  @service declare provinceList: ProvinceListService;

  queryParams = {
    municipalityLabels: {
      as: QueryParameterKeys.municipalities,
      refreshModel: true,
    },
    provinceLabels: {
      as: QueryParameterKeys.provinces,
      refreshModel: true,
    },
    governingBodyClassifications: {
      as: QueryParameterKeys.governingBodies,
      refreshModel: true,
    },
    sort: { refreshModel: true },
    page: { refreshModel: true },
    itemsPerPage: { refreshModel: true },
  };

  private classificationCodes?: GoverningBodyClassificationCodeModel[];

  async beforeModel() {
    await this.currentSession.load();
    if (!this.currentSession.isLoggedIn) {
      return this.router.transitionTo('home');
    }
  }

  async model(
    params: ValidationReportsParams,
  ): Promise<ValidationReportsModel> {
    const query: Record<string, unknown> = {
      sort: params.sort || '-created',
      include:
        'session.governing-body-abstract.administrative-unit,session.governing-body-abstract.classification',
      page: {
        size: Number(params.itemsPerPage) || 20,
        number: Number(params.page) || 0,
      },
    };

    const governingBody = await this.governingBodyFilter(params);
    if (governingBody) {
      query['filter'] = {
        session: { 'governing-body-abstract': governingBody },
      };
    }

    const reports = (await this.store.query(
      'report',
      query,
    )) as AdapterPopulatedRecordArrayWithMeta<ReportModel>;

    const rows = await Promise.all(
      reports.slice().map(async (report) => {
        return { report, session: (await report.session) ?? null };
      }),
    );

    return this.rowsWithMeta(rows, reports.meta?.count ?? 0);
  }

  async setupController(
    controller: ValidationReportsController,
    model: ValidationReportsModel,
    transition: Transition,
  ) {
    super.setupController(controller, model, transition);
    controller.governingBodyOptions = await this.governingBodyOptions();
    controller.restoreSelectedFilters();
  }

  private rowsWithMeta(
    rows: ReportRow[],
    count: number,
  ): ValidationReportsModel {
    const model = rows as ValidationReportsModel;
    model.meta = { count };

    return model;
  }

  private async governingBodyFilter(
    params: ValidationReportsParams,
  ): Promise<Filter | undefined> {
    const governingBody: Filter = {};

    const administrativeUnit = await this.administrativeUnitFilter(params);
    if (administrativeUnit) {
      governingBody['administrative-unit'] = administrativeUnit;
    }

    const classificationIds = await this.classificationIds(
      params.governingBodyClassifications,
    );
    if (classificationIds.length) {
      governingBody['classification'] = {
        ':id:': classificationIds.join(','),
      };
    }

    if (!Object.keys(governingBody).length) {
      return undefined;
    }

    return governingBody;
  }

  private async administrativeUnitFilter(
    params: ValidationReportsParams,
  ): Promise<Filter | undefined> {
    const { isAbb, isSupplier, groupId } = this.currentSession;
    if (!isAbb && !isSupplier) {
      return groupId ? { ':id:': groupId } : undefined;
    }

    const [municipalityIds, provinceIds] = await Promise.all([
      this.municipalityList.getLocationIdsFromLabels(params.municipalityLabels),
      this.provinceList.getProvinceIdsFromLabels(params.provinceLabels ?? ''),
    ]);

    const locationIds = [...municipalityIds, ...provinceIds];
    return locationIds.length
      ? { location: { ':id:': locationIds.join(',') } }
      : undefined;
  }

  private async classificationIds(
    governingBodyClassifications?: string,
  ): Promise<string[]> {
    const labels = deserializeLabels(governingBodyClassifications);
    if (!labels.length) {
      return [];
    }

    return (await this.loadClassificationCodes())
      .filter((code) => labels.includes(code.label))
      .map((code) => code.id);
  }

  private async loadClassificationCodes() {
    this.classificationCodes ??= (
      await this.store.query('governing-body-classification-code', {
        page: { size: 999 },
        sort: 'label',
      })
    ).slice();

    return this.classificationCodes;
  }

  private async governingBodyOptions() {
    const codes = await this.loadClassificationCodes();

    const seen = new Set<string>();
    return codes
      .filter((code) => {
        if (!code.label || seen.has(code.label)) {
          return false;
        }
        seen.add(code.label);
        return true;
      })
      .map((code) => ({
        id: code.id,
        label: code.label,
        type: QueryParameterKeys.governingBodies,
      }));
  }
}
