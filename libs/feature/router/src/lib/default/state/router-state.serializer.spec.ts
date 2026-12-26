import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { navigation } from '@ngrx/router-store/data-persistence'
import { routerReducer, StoreRouterConnectingModule } from '@ngrx/router-store'
import { Actions, EffectsModule } from '@ngrx/effects'
import { Store, StoreModule } from '@ngrx/store'
import { firstValueFrom } from 'rxjs'
import { ROUTER_STATE_KEY } from '../constants'
import { RouterStateWithComponentsSerializer } from './router-state.serializer'
import { selectCurrentRoute } from './router.selectors'

@Component({ template: 'parent' })
class ParentComponent {}

@Component({ template: 'record' })
class RecordComponent {}

describe('RouterStateWithComponentsSerializer', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        // the default runtime checks of NgRx: the actions and the state are frozen
        StoreModule.forRoot({ [ROUTER_STATE_KEY]: routerReducer }),
        EffectsModule.forRoot(),
        StoreRouterConnectingModule.forRoot({
          stateKey: ROUTER_STATE_KEY,
          serializer: RouterStateWithComponentsSerializer,
        }),
      ],
      providers: [
        provideRouter([
          { path: 'home', component: ParentComponent },
          { path: 'record/:id', component: RecordComponent },
        ]),
      ],
    })
  })

  it('freezes the state but not the components, which can still be displayed', async () => {
    const harness = await RouterTestingHarness.create('/record/abc?q=1')
    const route = await firstValueFrom(
      TestBed.inject(Store).select(selectCurrentRoute)
    )
    expect(Object.isFrozen(route)).toBe(true)
    expect(Object.isFrozen(route.routeConfig)).toBe(true)
    expect(Object.isFrozen(RecordComponent)).toBe(false)
    expect(harness.routeNativeElement?.textContent).toBe('record')
  })

  it('gives the same route as the Angular router', async () => {
    await RouterTestingHarness.create('/record/abc?q=1#top')
    const route = await firstValueFrom(
      TestBed.inject(Store).select(selectCurrentRoute)
    )
    const expected = TestBed.inject(Router).routerState.snapshot.root.firstChild
    expect(route.component).toBe(RecordComponent)
    expect(route.routeConfig.component).toBe(RecordComponent)
    expect(route.routeConfig.path).toBe('record/:id')
    expect(route.params).toEqual({ id: 'abc' })
    expect(route.paramMap.get('id')).toBe('abc')
    expect(route.queryParams).toEqual({ q: '1' })
    expect(route.fragment).toBe('top')
    expect(route.url).toEqual(expected?.url)
    expect(route.children).toEqual([])
  })

  it('lets the effects find a route from its component', async () => {
    const run = jest.fn()
    TestBed.inject(Actions)
      .pipe(navigation(RecordComponent, { run }))
      .subscribe()
    const harness = await RouterTestingHarness.create('/home')
    expect(run).not.toHaveBeenCalled()
    await harness.navigateByUrl('/record/abc')
    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0][0].params).toEqual({ id: 'abc' })
  })
})
