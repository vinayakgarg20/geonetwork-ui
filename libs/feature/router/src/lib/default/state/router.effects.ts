import { Location } from '@angular/common'
import { inject, Injectable } from '@angular/core'
import { ActivatedRouteSnapshot, Router } from '@angular/router'
import { MdViewActions } from '@geonetwork-ui/feature/record'
import {
  FieldsService,
  Paginate,
  SearchActions,
  SetFilters,
  SetSortBy,
} from '@geonetwork-ui/feature/search'
import {
  FieldFilters,
  SortByEnum,
  SortByField,
} from '@geonetwork-ui/common/domain/model/search'
import { Actions, createEffect, ofType } from '@ngrx/effects'
import { navigation } from '@ngrx/router-store/data-persistence'
import { of, pairwise, startWith } from 'rxjs'
import {
  filter,
  map,
  mergeMap,
  switchMap,
  take,
  tap,
  withLatestFrom,
} from 'rxjs/operators'
import * as RouterActions from './router.actions'
import { RouterFacade } from './router.facade'
import { ROUTE_PARAMS } from '../constants'
import { sortByFromString, sortByToString } from '@geonetwork-ui/util/shared'
import { ROUTER_CONFIG, RouterConfigModel } from '../router.config'
import { RouterService } from '../router.service'

function getPage(params: Record<string, string>): number {
  return ROUTE_PARAMS.PAGE in params ? parseInt(params[ROUTE_PARAMS.PAGE]) : 1
}

function isSame(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

@Injectable()
export class RouterEffects {
  private _actions$ = inject(Actions)
  private _router = inject(Router)
  private _location = inject(Location)
  private facade = inject(RouterFacade)
  private routerConfig = inject<RouterConfigModel>(ROUTER_CONFIG)
  private fieldsService = inject(FieldsService)
  private routerService = inject(RouterService)

  navigate$ = createEffect(
    () =>
      this._actions$.pipe(
        ofType(RouterActions.goAction),
        tap(({ path, query: queryParams, queryParamsHandling }) => {
          this._router.navigate([path], {
            queryParams,
            queryParamsHandling,
          })
        })
      ),
    { dispatch: false }
  )

  syncSearchState$ = createEffect(() =>
    this.facade.searchParams$.pipe(
      map((params) => params as Record<string, string>),
      switchMap((searchParams) =>
        this.fieldsService
          .buildFiltersFromFieldValues(searchParams)
          .pipe(map((filters) => [searchParams, filters] as const))
      ),
      startWith([null, {}] as unknown as [
        Record<string, string>,
        FieldFilters,
      ]),
      pairwise(),
      mergeMap(([[oldParams, oldFilters], [newParams, newFilters]]) => {
        const searchId = this.routerConfig.searchStateId
        const isFirst = oldParams === null
        const sortBy = this.getSortBy(newParams)
        const page = getPage(newParams)
        const actions: SearchActions[] = []
        if (!isSame(newFilters, oldFilters)) {
          actions.push(new SetFilters(newFilters, searchId))
        }
        if (isFirst || !isSame(sortBy, this.getSortBy(oldParams))) {
          actions.push(new SetSortBy(sortBy, searchId))
        }
        if (isFirst || page !== getPage(oldParams)) {
          actions.push(new Paginate(page, searchId))
        }
        return actions
      })
    )
  )

  private getSortBy(params: Record<string, string>): SortByField {
    return ROUTE_PARAMS.SORT in params
      ? sortByFromString(params[ROUTE_PARAMS.SORT])
      : this.routerService.getDefaultSort()
  }

  /**
   * This effect is needed because on the page load, the search params from the URL are
   * directly applied to the underlying search facade; this means that it doesn't go
   * through the RouterSearchService which makes sure that a relevancy sort is applied
   * whenever there's a full text search criteria set.
   */
  applyInitialRelevancySort$ = createEffect(
    () =>
      this.facade.searchParams$.pipe(
        take(1),
        tap((filters) => {
          const relevancySort = sortByToString(SortByEnum.RELEVANCY)
          if (
            filters['q'] &&
            (!Array.isArray(filters['q']) || filters['q'].length > 0) &&
            !filters[ROUTE_PARAMS.SORT]
          ) {
            this.facade.updateSearch({
              ...filters,
              [ROUTE_PARAMS.SORT]: relevancySort,
            })
          }
        })
      ),
    { dispatch: false }
  )

  /**
   * This effect will load the metadata when a navigation to
   * a metadata record happens
   */
  navigateToMetadata$ = createEffect(() =>
    this._actions$.pipe(
      navigation(this.routerConfig.recordRouteComponent, {
        run: (activatedRouteSnapshot: ActivatedRouteSnapshot) => {
          return of(
            MdViewActions.setIncompleteMetadata({
              incomplete: {
                uniqueIdentifier: activatedRouteSnapshot.params.metadataUuid,
                title: '',
              },
            }),
            MdViewActions.loadFullMetadata({
              uuid: activatedRouteSnapshot.params.metadataUuid,
            })
          )
        },

        onError(a: ActivatedRouteSnapshot, e) {
          console.error('Navigation failed', e)
        },
      })
    )
  )

  /**
   * This effect will correct the record kind in the URL when
   * the loaded metadata does not match the current route
   */
  correctRecordUrl$ = createEffect(
    () =>
      this._actions$.pipe(
        ofType(MdViewActions.loadFullMetadataSuccess),
        withLatestFrom(this.facade.currentRoute$),
        filter(
          ([{ full }, route]) =>
            !!full.kind &&
            full.uniqueIdentifier === route?.params.metadataUuid &&
            route.url[0]?.path !== this.facade.routeMap[full.kind]
        ),
        tap(([{ full }]) => {
          this._router.navigate(
            ['/', this.facade.routeMap[full.kind], full.uniqueIdentifier],
            {
              queryParamsHandling: 'preserve',
              preserveFragment: true,
              replaceUrl: true,
            }
          )
        })
      ),
    { dispatch: false }
  )

  /**
   * This effect will close the metadata when a navigation to
   * the search results happens
   */
  navigateToSearch$ = createEffect(() =>
    this._actions$.pipe(
      navigation(this.routerConfig.searchRouteComponent, {
        run: () => MdViewActions.closeMetadata(),
      })
    )
  )

  navigateBack$ = createEffect(
    () =>
      this._actions$.pipe(
        ofType(RouterActions.backAction),
        tap(() => this._location.back())
      ),
    { dispatch: false }
  )

  navigateForward$ = createEffect(
    () =>
      this._actions$.pipe(
        ofType(RouterActions.forwardAction),
        tap(() => this._location.forward())
      ),
    { dispatch: false }
  )
}
