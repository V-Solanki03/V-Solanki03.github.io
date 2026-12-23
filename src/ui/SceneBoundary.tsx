import { Component, type ReactNode } from 'react'
import { setState } from '@/lib/store'

/** If the 3D scene fails, the 2D version of the same scene takes over. */
export class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    setState({ flat: true })
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
