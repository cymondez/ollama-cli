export interface OllamaModelSummary {
  name: string;
}

interface ModelListResponse {
  models?: Array<{
    name?: string;
    model?: string;
  }>;
}

export function extractModelNames(response: unknown): string[] {
  const models = (response as ModelListResponse | null | undefined)?.models || [];

  return models
    .map((model) => model.name || model.model || '')
    .filter((name) => name.length > 0);
}

export function hasModel(response: unknown, modelName: string): boolean {
  return extractModelNames(response).some((name) => name === modelName);
}
