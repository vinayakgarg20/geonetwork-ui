import {
  Component,
  AfterViewInit,
  ElementRef,
  Input,
  ViewChild,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  TemplateRef,
  Renderer2,
  ViewContainerRef,
  EmbeddedViewRef,
  inject,
  ChangeDetectionStrategy,
} from '@angular/core'
import tippy, { Instance, Plugin } from 'tippy.js'

// Escape hides the popover, wherever the focus is (RGAA 10.13)
const hideOnEscape: Plugin = {
  name: 'hideOnEscape',
  defaultValue: true,
  fn({ hide }) {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    return {
      onShow: () => document.addEventListener('keydown', onKeyDown),
      onHide: () => document.removeEventListener('keydown', onKeyDown),
    }
  },
}

@Component({
  selector: 'gn-ui-popover',
  templateUrl: './popover.component.html',
  styleUrls: ['./popover.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
})
export class PopoverComponent implements AfterViewInit, OnChanges, OnDestroy {
  private viewContainerRef = inject(ViewContainerRef)
  private renderer = inject(Renderer2)

  @ViewChild('popoverContent', { static: false }) popoverContent: ElementRef
  @Input() content: string | TemplateRef<any>
  @Input() theme:
    'light' | 'light-border' | 'translucent' | 'material' | 'dark' | ''
  // names the trigger and makes it reachable with the keyboard, which shows the popover;
  // give it when the projected content is not focusable itself (an icon, a text)
  @Input() label: string

  private tippyInstance: Instance
  private view: EmbeddedViewRef<any>

  private getContent(): string | HTMLElement {
    if (this.content instanceof TemplateRef) {
      if (this.view) {
        this.view.destroy()
      }
      this.view = this.viewContainerRef.createEmbeddedView(this.content)
      this.view.detectChanges()
      const wrapper = this.renderer.createElement('div') // Create a wrapper div
      this.view.rootNodes.forEach((node) => {
        this.renderer.appendChild(wrapper, node) // Append each root node to the wrapper
      })
      return wrapper
    }
    return this.content
  }

  ngAfterViewInit(): void {
    this.tippyInstance = tippy(this.popoverContent.nativeElement as Element, {
      content: this.getContent(),
      allowHTML: true,
      theme: this.theme,
      // the pointer can move onto the popover without hiding it
      interactive: true,
      appendTo: () => document.body,
      // the trigger is described by the popover while it is shown
      aria: { content: 'describedby', expanded: false },
      plugins: [hideOnEscape],
    })
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['theme']) {
      this.theme = changes['theme'].currentValue
      if (this.tippyInstance) {
        this.tippyInstance.setProps({ theme: this.theme })
      }
    }
    if (changes['content']) {
      this.content = changes['content'].currentValue
      if (this.tippyInstance) {
        this.tippyInstance.setContent(this.getContent())
      }
    }
  }

  show() {
    this.tippyInstance?.show()
  }

  ngOnDestroy(): void {
    if (this.tippyInstance) {
      this.tippyInstance.destroy()
    }
    if (this.view) {
      this.view.destroy()
    }
  }
}
