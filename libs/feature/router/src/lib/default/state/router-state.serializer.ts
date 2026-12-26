import { Injectable } from '@angular/core'
import { RouterStateSnapshot } from '@angular/router'
import {
  FullRouterStateSerializer,
  SerializedRouterStateSnapshot,
} from '@ngrx/router-store'

type SerializedRoute = SerializedRouterStateSnapshot['root']

/**
 * In development, NgRx freezes everything that goes in the store, and Angular cannot use a component class which is
 * frozen. The freezing only follows the own properties of an object: here the component is given by the prototype, so it
 * can still be read from the store but it is left untouched.
 */
class WithComponent {
  #component: unknown

  constructor({ component, ...properties }: Record<string, unknown>) {
    this.#component = component
    Object.assign(this, properties)
  }

  get component() {
    return this.#component
  }
}

function protectComponents(route: SerializedRoute): SerializedRoute {
  const children = route.children.map(protectComponents)
  return new WithComponent({
    ...route,
    routeConfig:
      route.routeConfig && new WithComponent({ ...route.routeConfig }),
    children,
    firstChild: children[0],
  }) as unknown as SerializedRoute
}

@Injectable()
export class RouterStateWithComponentsSerializer extends FullRouterStateSerializer {
  override serialize(
    routerState: RouterStateSnapshot
  ): SerializedRouterStateSnapshot {
    const { root, url } = super.serialize(routerState)
    return { root: protectComponents(root), url }
  }
}
