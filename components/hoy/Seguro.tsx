"use client";

import { Component, type ReactNode } from "react";

// Si una cosa no se puede cargar, lo dice en su sitio: el resto de Hoy sigue funcionando.
export class Seguro extends Component<{ aviso: ReactNode; children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() {
    return { fallo: true };
  }
  render() {
    return this.state.fallo ? this.props.aviso : this.props.children;
  }
}
