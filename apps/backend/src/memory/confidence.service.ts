import { Injectable } from '@nestjs/common';
import {
  computeConfidence,
  type ConfidenceResult,
  type PriorIncidentRef,
} from '@aina/ai-core';

@Injectable()
export class ConfidenceService {
  score(priors: PriorIncidentRef[], currentTimeBucket: string): ConfidenceResult {
    return computeConfidence(priors, currentTimeBucket);
  }
}
