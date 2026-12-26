import { CommonModule } from '@angular/common'
import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
} from '@angular/core'
import { SearchFacade, SearchService } from '@geonetwork-ui/feature/search'
import { TranslateDirective } from '@ngx-translate/core'
import { RecordsCountComponent } from '../records-count/records-count.component'
import { Observable, Subscription } from 'rxjs'
import { RecordsListComponent } from '../records-list.component'
import { map, take } from 'rxjs/operators'
import { SearchFiltersComponent } from '../../dashboard/search-filters/search-filters.component'
import { provideNgIconsConfig } from '@ng-icons/core'
import { NewRecordBarComponent } from '../new-record-bar/new-record-bar.component'

@Component({
  selector: 'md-editor-all-records',
  templateUrl: './all-records.component.html',
  styleUrls: ['./all-records.component.css'],
  standalone: true,
  imports: [
    CommonModule,
    TranslateDirective,
    RecordsCountComponent,
    RecordsListComponent,
    SearchFiltersComponent,
    NewRecordBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNgIconsConfig({
      size: '1.5rem',
    }),
  ],
})
export class AllRecordsComponent implements OnInit, OnDestroy {
  searchFacade = inject(SearchFacade)
  searchService = inject(SearchService)
  searchFields = ['user', 'changeDate', 'recordKind']
  searchText$: Observable<string | null>
  subscription: Subscription

  ngOnInit() {
    this.subscription = this.searchFacade.searchFilters$
      .pipe(
        map((filters) => {
          if ('owner' in filters) {
            const { owner, ...rest } = filters
            return rest
          }
          return filters
        }),
        take(1)
      )
      .subscribe((filters) => {
        this.searchService.setFilters(filters)
      })
    this.searchText$ = this.searchFacade.searchFilters$.pipe(
      map((filters) => ('any' in filters ? (filters['any'] as string) : null))
    )
  }

  ngOnDestroy() {
    this.searchFacade.updateFilters({ any: '' })
    this.subscription.unsubscribe()
  }
}
