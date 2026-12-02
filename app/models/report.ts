import Model, {
  attr,
  belongsTo,
  hasMany,
  type AsyncBelongsTo,
  type AsyncHasMany,
} from '@ember-data/model';
import type SessionModel from './session';
import type ValidationresultModel from './validationresult';

export default class ReportModel extends Model {
  @attr('boolean') declare conforms?: boolean;
  @attr('date') declare created?: Date;

  @belongsTo('session', { async: true, inverse: 'reports' })
  declare session: AsyncBelongsTo<SessionModel>;

  @hasMany('validationresult', { async: true, inverse: 'report' })
  declare validationresults: AsyncHasMany<ValidationresultModel>;
}

declare module 'ember-data/types/registries/model' {
  export default interface ModelRegistry {
    report: ReportModel;
  }
}
