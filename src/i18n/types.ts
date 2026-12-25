import type { BasePattern, Difficulty, PaperSize, PieceId } from '../core';
import type { PhotoGuidanceCode } from '../core/vision/types';

export const SUPPORTED_LOCALES = ['en', 'tr'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export interface LocaleMeta {
  readonly code: Locale;
  readonly shortLabel: string;
  readonly nativeName: string;
}

export const LOCALE_META: Readonly<Record<Locale, LocaleMeta>> = {
  en: {
    code: 'en',
    shortLabel: 'EN',
    nativeName: 'English',
  },
  tr: {
    code: 'tr',
    shortLabel: 'TR',
    nativeName: 'Türkçe',
  },
};

export type BuiltInThemeId =
  | 'studio-classic'
  | 'natural-wood'
  | 'rainbow-acrylic'
  | 'nordic-pastel'
  | 'monochrome-slate';

export interface PuzzleTranslation {
  readonly name: string;
  readonly description: string;
}

export interface TranslationCatalog {
  readonly sync: {
    readonly menuLabel: string;
    readonly title: string;
    readonly off: string;
    readonly connecting: string;
    readonly offline: string;
    readonly connected: string;
    readonly waiting: string;
    readonly problem: string;
    readonly intro: string;
    readonly create: string;
    readonly scan: string;
    readonly pasteLabel: string;
    readonly connect: string;
    readonly badLink: string;
    readonly unsupported: string;
    readonly devices: string;
    readonly thisDevice: string;
    readonly openNow: string;
    readonly lastSeen: string;
    readonly alone: string;
    readonly rename: string;
    readonly addDevice: string;
    readonly hideCode: string;
    readonly codeHint: string;
    readonly codeWarning: string;
    readonly copyLink: string;
    readonly copied: string;
    readonly copyFailed: string;
    readonly searching: string;
    readonly notFound: string;
    readonly retry: string;
    readonly source: string;
    readonly adds: string;
    readonly nothing: string;
    readonly solves: string;
    readonly boards: string;
    readonly prints: string;
    readonly themes: string;
    readonly removed: string;
    readonly keeps: string;
    readonly names: string;
    readonly confirm: string;
    readonly leave: string;
    readonly leaveConfirm: string;
    readonly backup: string;
    readonly backupHint: string;
    readonly exportFile: string;
    readonly importFile: string;
    readonly badFile: string;
    readonly failed: string;
    readonly cameraError: string;
    readonly cameraHint: string;
    readonly receive: string;
    readonly receiveMore: string;
    readonly alreadyHere: string;
    readonly placeTitle: string;
    readonly addPlayer: string;
    readonly combineWith: string;
    readonly taken: string;
    readonly pickTitle: string;
    readonly exportAll: string;
  };
  readonly players: {
    readonly first: string;
    readonly switchLabel: string;
    readonly title: string;
    readonly done: string;
    readonly local: string;
    readonly progress: string;
    readonly rename: string;
    readonly switch: string;
    readonly add: string;
    readonly name: string;
    readonly save: string;
    readonly play: string;
    readonly cancel: string;
    readonly invalidName: string;
    readonly duplicate: string;
    readonly storageError: string;
  };
  readonly app: {
    readonly brandTitle: string;
    readonly documentTitle: string;
    readonly solvingModeAria: string;
    readonly modeDigital: string;
    readonly modePhysical: string;
    readonly languageSwitcherAria: string;
    readonly switchLanguageTo: string;
    readonly moreMenuAria: string;
    readonly menuThemeLabel: string;
    readonly menuPrintLabel: string;
    readonly menuPrintSubtitle: string;
    readonly menuLanguageLabel: string;
    readonly themeButtonTitle: string;
    readonly printButtonLabel: string;
    readonly printButtonShort: string;
    readonly printButtonTitle: string;
    readonly difficultyRatingTitle: string;
    readonly statusSolved: string;
    readonly statusOverlap: string;
    readonly statusDeskMode: string;
    readonly prevPuzzleAria: string;
    readonly nextPuzzleAria: string;
    readonly openLibraryAria: string;
    readonly choosePuzzleAria: string;
    readonly finishedDialogAria: string;
    readonly finishedHeading: string;
    readonly upNext: string;
    readonly viewBoard: string;
    readonly victorySolvedTitle: string;
    readonly victoryProgressSaved: string;
    readonly victoryWithoutHints: string;
    readonly victoryWithHintSingular: string;
    readonly victoryWithHintPlural: string;
    readonly nextPuzzle: string;
    readonly nextPuzzleTitle: string;
    readonly shortcutsPrefix: string;
    readonly shortcutsKeysLabel: string;
    readonly shortcutsRotate: string;
    readonly shortcutsFlip: string;
    readonly shortcutsHint: string;
    readonly shortcutsReset: string;
  };
  readonly difficulties: Readonly<
    Record<
      Difficulty,
      {
        readonly label: string;
        readonly shortLabel: string;
      }
    >
  >;
  readonly pieces: Readonly<Record<PieceId, string>>;
  readonly builtInThemes: Readonly<Record<BuiltInThemeId, string>>;
  readonly puzzleList: {
    readonly libraryAria: string;
    readonly heading: string;
    readonly solvedProgress: string;
    readonly reset: string;
    readonly cancel: string;
    readonly clear: string;
    readonly clearTitle: string;
    readonly done: string;
    readonly completedAria: string;
    readonly filterDifficultyAria: string;
    readonly printStatus: string;
    readonly unavailable: string;
    readonly filterAll: string;
    readonly searchPlaceholder: string;
    readonly searchAria: string;
    readonly sortByDifficultyTitle: string;
    readonly sortByCodeTitle: string;
    readonly showUnsolvedTitle: string;
    readonly toDo: string;
    readonly filteredListAria: string;
    readonly emptyMessage: string;
    readonly showAll: string;
    readonly solvedAria: string;
    readonly solvedBadge: string;
    readonly solvedDigitalAndPhysical: string;
    readonly solvedPhysical: string;
  };
  readonly controlBar: {
    readonly toolbarAria: string;
    readonly flippedSuffix: string;
    readonly selectionHint: string;
    readonly rotateCcwTitle: string;
    readonly rotateCwTitle: string;
    readonly flipTitle: string;
    readonly flipLabel: string;
    readonly hintTitle: string;
    readonly hideHint: string;
    readonly hint: string;
    readonly resetTitle: string;
    readonly reset: string;
  };
  readonly board: {
    readonly zoomControlsAria: string;
    readonly zoomOut: string;
    readonly zoomIn: string;
    readonly zoomResetAria: string;
    readonly zoomResetTitle: string;
    readonly boardAria: string;
    readonly pieceAria: string;
    readonly pieceAriaFlipped: string;
    readonly rotateHandleAria: string;
  };
  readonly printLog: {
    readonly dialogTitle: string;
    readonly downloaded: string;
    readonly downloadHint: string;
    readonly emptyDownloaded: string;
    readonly downloadError: string;
    readonly review: string;
    readonly title: string;
    readonly shared: string;
    readonly planned: string;
    readonly printed: string;
    readonly unprinted: string;
    readonly add: string;
    readonly finish: string;
    readonly details: string;
    readonly configure: string;
    readonly note: string;
    readonly example: string;
    readonly date: string;
    readonly log: string;
    readonly queue: string;
    readonly variation: string;
    readonly remove: string;
    readonly confirm: string;
    readonly unprintedHint: string;
    readonly emptyPlanned: string;
    readonly emptyPrinted: string;
    readonly emptyUnprinted: string;
  };
  readonly paperPrint: {
    readonly tab: string;
    readonly title: string;
    readonly subtitle: string;
    readonly scopeAria: string;
    readonly single: string;
    readonly book: string;
    readonly onePerPage: string;
    readonly moreOptions: string;
    readonly choosePuzzles: string;
    readonly color: string;
    readonly paperSize: string;
    readonly papers: Readonly<Record<PaperSize, string>>;
    readonly squareSizeHelp: string;
    readonly sizeRange: string;
    readonly selected: string;
    readonly selectShown: string;
    readonly tooLarge: string;
    readonly puzzleTooLarge: string;
    readonly bookTooLarge: string;
    readonly emptyBook: string;
    readonly scaleHeading: string;
    readonly scaleNote: string;
    readonly bookScaleNote: string;
    readonly bindingNote: string;
    readonly previewAria: string;
    readonly coverPreviewAria: string;
    readonly download: string;
    /** Text printed in the PDF. */
    readonly page: {
      readonly bookTitle: string;
      readonly onePuzzle: string;
      readonly puzzleCount: string;
      readonly version: string;
      readonly piecesTitle: string;
      readonly piecesCut: string;
      readonly piecesAlone: string;
      readonly referenceScale: string;
      readonly referenceSize: string;
      readonly squareSize: string;
      readonly turned: string;
      readonly pageNumber: string;
    };
  };
  readonly physicalView: {
    readonly sectionAria: string;
    readonly referenceModeChip: string;
    readonly dimensionsTitle: string;
    readonly dimensionsChip: string;
    readonly themeChip: string;
    readonly printButtonTitle: string;
    readonly printButton: string;
    readonly targetSilhouetteAria: string;
    readonly verifyWithPhoto: string;
    readonly hintProgress: string;
    readonly solution: string;
    readonly hideHints: string;
    readonly solved: string;
    readonly logPhysicalSolve: string;
    readonly markSolved: string;
    readonly nextPuzzle: string;
    readonly instructionsLead: string;
    readonly instructionsHintLabel: string;
    readonly instructionsMiddle: string;
    readonly instructionsPhotoLabel: string;
    readonly instructionsOr: string;
    readonly instructionsPrintLabel: string;
    readonly instructionsEnd: string;
  };
  readonly scan: {
    readonly upload: string;
    readonly batchHint: string;
    readonly progress: string;
    readonly stop: string;
    readonly stopHint: string;
    readonly summary: {
      readonly saved: string;
      readonly already: string;
      readonly review: string;
      readonly unrecognized: string;
      readonly duplicate: string;
    };
    readonly menuSubtitle: string;
    readonly title: string;
    readonly subtitle: string;
    readonly heading: string;
    readonly busy: string;
    readonly failed: string;
    readonly retry: string;
    readonly none: string;
    readonly choose: string;
    readonly saved: string;
    readonly already: string;
    readonly undo: string;
    readonly undone: string;
    readonly match: string;
  };
  readonly photoVerify: {
    readonly modalTitle: string;
    readonly modalSubtitle: string;
    readonly close: string;
    readonly closeAria: string;
    readonly errorReadImage: string;
    readonly errorUnsupportedFile: string;
    readonly errorNoLiveCamera: string;
    readonly errorCameraPermission: string;
    readonly dropzoneHeading: string;
    readonly dropzoneTip: string;
    readonly takePhoto: string;
    readonly uploadPhoto: string;
    readonly uploadShort: string;
    readonly liveViewfinder: string;
    readonly liveCamera: string;
    readonly cancel: string;
    readonly capturePhoto: string;
    readonly verdictVerified: string;
    readonly verdictClose: string;
    readonly verdictNoShape: string;
    readonly verdictMismatch: string;
    readonly saveAsSolved: string;
    readonly perspectiveImgAlt: string;
    readonly overlayCanvasAria: string;
    readonly legendDetected: string;
    readonly legendTarget: string;
    readonly sensitivityLabel: string;
    readonly sensitivityAuto: string;
    readonly sensitivityHelp: string;
    readonly applyStraightening: string;
    readonly straightenAngle: string;
    readonly resetCorners: string;
    readonly showMaskTint: string;
    readonly silhouetteMatchLabel: string;
    readonly silhouetteMatchValue: string;
    readonly detectedAngleLabel: string;
    readonly mirroredSuffix: string;
    readonly guidance: Readonly<Record<PhotoGuidanceCode, string>>;
  };
  readonly stlExport: {
    readonly stencilGapWarning: string;
    readonly modalTitle: string;
    readonly modalSubtitle: string;
    readonly done: string;
    readonly closeAria: string;
    readonly printOptions: string;
    readonly previewDownload: string;
    readonly whatToPrint: string;
    readonly outerShape: string;
    readonly rectangular: string;
    readonly contour: string;
    readonly filament: string;
    readonly parts: string;
    readonly styleGroupAria: string;
    readonly styles: {
      readonly tray: { readonly label: string; readonly subtitle: string };
      readonly stencil: { readonly label: string; readonly subtitle: string };
      readonly pieces: { readonly label: string; readonly subtitle: string };
    };
    readonly squareSizeLabel: string;
    readonly sizeVerySmall: string;
    readonly sizeSmall: string;
    readonly sizeMedium: string;
    readonly sizeLarge: string;
    readonly sizeVeryLarge: string;
    readonly squareSizeHelp: string;
    readonly pieceThicknessLabel: string;
    readonly pocketDepthLabel: string;
    readonly basePattern: string;
    readonly patternHelpLabel: string;
    readonly patternHelp: Readonly<Record<BasePattern, string>>;
    readonly patterns: Readonly<Record<BasePattern, string>>;
    readonly baseThicknessLabel: string;
    readonly wallWidthLabel: string;
    readonly clearanceLabel: string;
    readonly clearanceHelp: string;
    readonly resetDefaults: string;
    readonly previewLoadError: string;
    readonly reload: string;
    readonly loadingPreview: string;
    readonly downloadButton: string;
    readonly webglUnavailableLine1: string;
    readonly webglUnavailableLine2: string;
    readonly previewAria: string;
    readonly orbitHint: string;
  };
  readonly themeStudio: {
    readonly modalTitle: string;
    readonly modalSubtitle: string;
    readonly done: string;
    readonly closeAria: string;
    readonly defaultSetName: string;
    readonly customForkName: string;
    readonly savedSetsHeading: string;
    readonly newThemePlaceholder: string;
    readonly newThemeAria: string;
    readonly saveCopy: string;
    readonly emptySavedNote: string;
    readonly deleteThemeAria: string;
    readonly builtInPresetsHeading: string;
    readonly builtInPresetNote: string;
    readonly themeNameAria: string;
    readonly rename: string;
    readonly singleColorPrompt: string;
    readonly uniformColorAria: string;
    readonly applyToAll: string;
    readonly pieceColorAria: string;
    readonly previewPieceTitle: string;
  };
}
