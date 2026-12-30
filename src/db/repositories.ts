import { createPhotoUploadRepository } from '@/features/journal/drive/photoUploadRepository';
import { createCalculatorRepository } from '@/features/expenses/calculatorRepository';
import { createExpenseRepository } from '@/features/expenses/expenseRepository';
import { createJournalRepository } from '@/features/journal/journalRepository';
import { createSharingRepository } from '@/features/sharing/sharingRepository';
import { createInventoryRepository } from '@/features/inventory/inventoryRepository';
import { createPackingRepository } from '@/features/packing/packingRepository';
import { createUnifiedPackingRepository } from '@/features/packing/unifiedPackingRepository';
import { createPreferencesRepository } from '@/features/packing/preferencesRepository';
import { createPurchaseRepository } from '@/features/packing/purchaseRepository';
import { createRecommendationRepository } from '@/features/packing/recommendationRepository';
import { createPlannerRepository } from '@/features/planner/plannerRepository';
import { createCompanionRepository } from '@/features/planner/companionRepository';
import { createChecklistRepository } from '@/features/preparation/checklistRepository';
import { createSectionExtrasRepository } from '@/features/preparation/sectionExtrasRepository';
import { createTemplateRepository } from '@/features/preparation/templateRepository';
import { createTripRepository } from '@/features/trips/tripRepository';
import { createId } from '@/lib/id';

import { getDatabase, getPartitionDatabase } from './client';
import { storedFiles } from './files';
import type { Partition } from './partitions';
import { createClothingRepository } from '@/features/clothing/clothingRepository';
import { createCoverRepository } from '@/features/covers/coverRepository';
import { createMemoriesRepository } from '@/features/memories/memoriesRepository';
import { createGalleryRepository } from '@/features/journal/galleryRepository';
import { createTipsRepository } from '@/features/help/tipsRepository';
import { createGroupRepository } from '@/features/group/groupRepository';
import { createMyDocumentsRepository } from '@/features/group/myDocumentsRepository';
import { createPdfImportRepository } from '@/features/pdfImport/pdfImportRepository';
import { createDayPlanRepository } from '@/features/planner/dayPlanRepository';
import { createRemoteCacheRepository } from '@/features/remote/remoteCacheRepository';
import { createRouteUndoRepository } from '@/features/route/routeUndoRepository';
import { getSchemaVersion } from './migrate';

/**
 * Resolves repositories bound to the shared app database. Stores depend on
 * this module; screens never touch SQL directly.
 */
export async function getRepositories(partition?: Partition) {
  const db = partition ? await getPartitionDatabase(partition) : await getDatabase();
  const checklists = createChecklistRepository(db, { createId });
  const packing = createPackingRepository(db, { createId });
  return {
    storedFiles: () => storedFiles(db),
    trips: createTripRepository(db, { createId }),
    checklists,
    sectionExtras: createSectionExtrasRepository(db, { createId, checklists }),
    templates: createTemplateRepository(db, { createId }),
    inventory: createInventoryRepository(db, { createId }),
    clothing: createClothingRepository(db, { createId }),
    memories: createMemoriesRepository(db, { createId }),
    packing,
    unifiedPacking: createUnifiedPackingRepository(db, { packing, checklists }),
    recommendations: createRecommendationRepository(db, { createId }),
    purchases: createPurchaseRepository(db, { createId }),
    preferences: createPreferencesRepository(db),
    tips: createTipsRepository(db),
    planner: createPlannerRepository(db, { createId }),
    companion: createCompanionRepository(db, { createId }),
    journal: createJournalRepository(db, { createId }),
    expenses: createExpenseRepository(db, { createId }),
    calculator: createCalculatorRepository(db, { createId }),
    sharing: createSharingRepository(db, {}),
    photoUploads: createPhotoUploadRepository(db, { createId }),
    gallery: createGalleryRepository(db),
    remoteCache: createRemoteCacheRepository(db),
    dayPlan: createDayPlanRepository(db),
    covers: createCoverRepository(db),
    pdfImports: createPdfImportRepository(db, { createId }),
    group: createGroupRepository(db, { createId }),
    routeUndo: createRouteUndoRepository(db),
    myDocuments: createMyDocumentsRepository(db, { createId }),
    schemaVersion: () => getSchemaVersion(db),
    countTasks: async () => {
      const row = await db.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM checklist_tasks k
         JOIN checklist_sections s ON s.id = k.section_id WHERE s.trip_id IS NOT NULL`,
        [],
      );
      return row?.count ?? 0;
    },
  };
}

export type Repositories = Awaited<ReturnType<typeof getRepositories>>;
