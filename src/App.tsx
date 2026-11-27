import { useCallback, useEffect, useState } from 'react';
import { AnimeDetailsView } from './components/AnimeDetailsView';
import { AnimeSearchView } from './components/AnimeSearchView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CreateDesignView } from './components/CreateDesignView';
import { DashboardView } from './components/DashboardView';
import { DataManagerModal } from './components/DataManagerModal';
import { DataSourcesView } from './components/DataSourcesView';
import { EditorView } from './components/EditorView';
import { MyProjectsView } from './components/MyProjectsView';
import { RankingEngineView } from './components/RankingEngineView';
import { SettingsView } from './components/SettingsView';
import { StudioSidebar } from './components/StudioSidebar';
import { TemplateGalleryView } from './components/TemplateGalleryView';
import { TopNavbar, type AppSection } from './components/TopNavbar';
import { createStarterProject } from './data/presets';
import type {
  NormalizedAnimeRecord,
  NormalizedEpisodeRecord,
  ProviderConfigState,
  ProviderId,
  RankedResultItem,
  RankingQueryConfig,
} from './types/anime';
import type {
  AnimeEntry,
  AppSettings,
  DesignProject,
  ExportRecord,
  TemplateCategory,
  UploadedAssetRecord,
} from './types/studio';
import { fetchServerProviderStatus } from './utils/animeProviders';
import {
  clearAllStudioCaches,
  idbAppendExport,
  idbDeleteAsset,
  idbDeleteProject,
  idbDeleteTemplate,
  idbLoadAnimeRecords,
  idbLoadAssets,
  idbLoadExports,
  idbLoadProjects,
  idbLoadTemplates,
  idbSaveAnimeRecord,
  idbSaveAsset,
  idbSaveProject,
  idbSaveTemplate,
  loadAppSettings,
  loadFavoriteAnimeIds,
  loadLightAutosaveDraft,
  loadSearchHistory,
  pushSearchHistory,
  saveAppSettings,
  saveLightAutosaveDraft,
  toggleFavoriteAnimeId,
} from './utils/indexedDbStorage';
import { getEffectiveScore10 } from './utils/rankingEngine';
import { getDimensionsForPreset, PROVIDER_LABELS } from './utils/studioLogic';

const MAX_HISTORY = 30;

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'editor';
    }
    return 'dashboard';
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() =>
    loadAppSettings()
  );
  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    loadSearchHistory()
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadFavoriteAnimeIds()
  );
  const [initialSearchQuery, setInitialSearchQuery] = useState('');

  const [savedProjects, setSavedProjects] = useState<DesignProject[]>([]);
  const [savedTemplates, setSavedTemplates] = useState<DesignProject[]>([]);
  const [cachedAnime, setCachedAnime] = useState<NormalizedAnimeRecord[]>([]);
  const [savedAssets, setSavedAssets] = useState<UploadedAssetRecord[]>([]);
  const [exportHistory, setExportHistory] = useState<ExportRecord[]>([]);
  const [providerStates, setProviderStates] = useState<ProviderConfigState[]>(
    []
  );

  const [selectedAnime, setSelectedAnime] =
    useState<NormalizedAnimeRecord | null>(null);

  const [currentProject, setCurrentProject] = useState<DesignProject>(() => {
    const draft = loadLightAutosaveDraft();
    return draft ?? createStarterProject('top_episodes', 'dark_red_cinema');
  });

  const [pastHistory, setPastHistory] = useState<DesignProject[]>([]);
  const [futureHistory, setFutureHistory] = useState<DesignProject[]>([]);
  const [dataModalOpen, setDataModalOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'project' | 'template';
    item: DesignProject;
  } | null>(null);

  const refreshAllStores = useCallback(async () => {
    const [projects, templates, anime, assets, exports] = await Promise.all([
      idbLoadProjects(),
      idbLoadTemplates(),
      idbLoadAnimeRecords(),
      idbLoadAssets(),
      idbLoadExports(),
    ]);
    setSavedProjects(projects);
    setSavedTemplates(templates);
    setCachedAnime(anime);
    setSavedAssets(assets);
    setExportHistory(exports);
    if (!selectedAnime && anime.length > 0) {
      setSelectedAnime(anime[0]);
    }
  }, [selectedAnime]);

  const refreshProviderStatus = useCallback(async () => {
    try {
      const states = await fetchServerProviderStatus(settings.enabledProviders);
      setProviderStates(states);
    } catch {
      // ignore if offline
    }
  }, [settings.enabledProviders]);

  useEffect(() => {
    void refreshAllStores();
  }, [refreshAllStores]);

  useEffect(() => {
    void refreshProviderStatus();
  }, [refreshProviderStatus]);

  useEffect(() => {
    saveLightAutosaveDraft(currentProject);
  }, [currentProject]);

  const commitProjectChange = useCallback(
    (updater: (prev: DesignProject) => DesignProject) => {
      setCurrentProject((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setPastHistory((h) => [...h.slice(-(MAX_HISTORY - 1)), prev]);
        setFutureHistory([]);
        return { ...next, updatedAt: new Date().toISOString() };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPastHistory((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setFutureHistory((f) => [currentProject, ...f]);
      setCurrentProject(previous);
      return past.slice(0, -1);
    });
  }, [currentProject]);

  const handleRedo = useCallback(() => {
    setFutureHistory((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setPastHistory((p) => [...p, currentProject]);
      setCurrentProject(next);
      return future.slice(1);
    });
  }, [currentProject]);

  const applyDefaultsToProject = (project: DesignProject): DesignProject => {
    const dims = getDimensionsForPreset(
      settings.defaultAspectRatio === 'custom'
        ? 'portrait_4_5'
        : settings.defaultAspectRatio
    );
    return {
      ...project,
      aspectRatio:
        settings.defaultAspectRatio === 'custom'
          ? project.aspectRatio
          : settings.defaultAspectRatio,
      width:
        settings.defaultAspectRatio === 'custom' ? project.width : dims.width,
      height:
        settings.defaultAspectRatio === 'custom' ? project.height : dims.height,
      jpgQuality: settings.defaultJpgQuality,
      typography: {
        ...project.typography,
        fontFamily: settings.defaultFontFamily,
      },
      footer: {
        ...project.footer,
        enabled: settings.defaultFooterEnabled,
        handleText: settings.defaultFooterHandle || '@OtakuFlQma',
      },
    };
  };

  const loadIntoEditor = (project: DesignProject) => {
    setPastHistory([]);
    setFutureHistory([]);
    setCurrentProject(project);
    setActiveSection('editor');
  };

  const handleCreateCategory = (category: TemplateCategory) => {
    const fresh = applyDefaultsToProject(
      createStarterProject(category, 'dark_red_cinema')
    );
    loadIntoEditor(fresh);
  };

  const handleSwitchCategory = (category: TemplateCategory) => {
    const fresh = createStarterProject(category, currentProject.styleId);
    commitProjectChange(() => fresh);
  };

  const handleSaveCurrentProject = async () => {
    const updated = await idbSaveProject(currentProject);
    setSavedProjects(updated);
  };

  const handleSaveAsTemplate = async () => {
    const updated = await idbSaveTemplate(currentProject);
    setSavedTemplates(updated);
  };

  const handleDuplicateCurrentProject = async () => {
    const clone: DesignProject = {
      ...currentProject,
      id: `proj-${Date.now()}`,
      name: `${currentProject.name} (نسخة)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated = await idbSaveProject(clone);
    setSavedProjects(updated);
    loadIntoEditor(clone);
  };

  const handleDuplicateSavedProject = async (project: DesignProject) => {
    const clone: DesignProject = {
      ...project,
      id: `proj-${Date.now()}`,
      name: `${project.name} (نسخة)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setSavedProjects(await idbSaveProject(clone));
  };

  const handleResetCurrentProject = () => {
    const fresh = createStarterProject(
      currentProject.category,
      currentProject.styleId
    );
    commitProjectChange(() => fresh);
  };

  const handleExportCompleted = async (format: 'png' | 'jpg') => {
    const nextHistory = await idbAppendExport({
      id: `exp-${Date.now()}`,
      projectId: currentProject.id,
      projectName: currentProject.name,
      category: currentProject.category,
      format,
      width: currentProject.width,
      height: currentProject.height,
      exportedAt: new Date().toISOString(),
    });
    setExportHistory(nextHistory);
  };

  const handleSaveUploadedAsset = async (
    asset: Omit<UploadedAssetRecord, 'id' | 'createdAt'>
  ) => {
    const record: UploadedAssetRecord = {
      ...asset,
      id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setSavedAssets(await idbSaveAsset(record));
  };

  const handleSaveAnimeRecord = async (record: NormalizedAnimeRecord) => {
    const updated = await idbSaveAnimeRecord(record);
    setCachedAnime(updated);
  };

  const handleSendEpisodesToEditor = (
    anime: NormalizedAnimeRecord,
    episodes: NormalizedEpisodeRecord[],
    provider: ProviderId,
    mode: 'anime_episode_list' | 'top_episodes' | 'single_episode'
  ) => {
    const base = applyDefaultsToProject(
      createStarterProject(mode, 'dark_red_cinema')
    );
    const titleAr = anime.titleAr || anime.titleEn || anime.titleRomaji;
    const providerLabel = PROVIDER_LABELS[provider].nameEn;

    const entries: AnimeEntry[] = episodes.map((ep, idx) => {
      const ratingInfo = ep.ratingsByProvider[provider];
      const score10 = getEffectiveScore10(ratingInfo);
      return {
        id: ep.id,
        rank: idx + 1,
        animeTitleAr: titleAr,
        animeTitleEn: anime.titleEn || anime.titleRomaji,
        seasonLabel: anime.releaseYear
          ? `${anime.format || 'TV'} · ${anime.releaseYear}`
          : anime.format || 'الموسم 1',
        episodeNumber: ep.episodeNumber,
        episodeTitle: ep.title || `الحلقة ${ep.episodeNumber}`,
        genres: anime.genres.slice(0, 3).join(' · '),
        rating: score10,
        ratingSource: providerLabel,
        providerId: provider,
        originStatus: ratingInfo?.status ?? 'missing',
        voteCount: ratingInfo?.voteCount ?? null,
        quote:
          mode === 'single_episode' && anime.synopsis
            ? anime.synopsis.slice(0, 140)
            : '',
        imageUrl: ep.stillUrl || anime.posterUrl || base.characterImage.url,
        imageFocusX: 50,
        imageFocusY: 25,
        imageZoom: 1,
      };
    });

    const project: DesignProject = {
      ...base,
      name: `${titleAr} — ${mode === 'single_episode' ? `EP ${episodes[0]?.episodeNumber ?? 1}` : 'تقييم الحلقات'}`,
      selectedProvider: provider,
      backgroundImage: {
        ...base.backgroundImage,
        url: anime.backdropUrl || anime.posterUrl || base.backgroundImage.url,
      },
      characterImage: {
        ...base.characterImage,
        url: anime.posterUrl || base.characterImage.url,
      },
      header: {
        ...base.header,
        arabicTitle:
          mode === 'single_episode'
            ? `تقييم الحلقة ${episodes[0]?.episodeNumber ?? 1} — ${titleAr}`
            : mode === 'top_episodes'
            ? `أعلى حلقات ${titleAr} تقييماً`
            : `تقييم حلقات ${titleAr}`,
        englishTitle: (anime.titleEn || anime.titleRomaji).toUpperCase(),
        animeName: titleAr,
        seasonNumber: anime.releaseYear ? String(anime.releaseYear) : 'الموسم 1',
        episodeNumber:
          episodes.length === 1
            ? `الحلقة ${episodes[0].episodeNumber}`
            : `${episodes.length} حلقة`,
        episodeTitle: episodes[0]?.title || '',
        ratingSource: providerLabel,
        customSubtitle: `المصدر المعتمد: ${providerLabel} · أوتاكو في القمة`,
      },
      entries,
    };

    loadIntoEditor(project);
  };

  const handleSendRankedToEditor = (
    items: RankedResultItem[],
    config: RankingQueryConfig
  ) => {
    const category: TemplateCategory =
      config.mode === 'highest_episodes' ||
      config.mode === 'lowest_episodes' ||
      config.mode === 'latest_episodes'
        ? 'top_episodes'
        : 'seasonal_rankings';

    const base = applyDefaultsToProject(
      createStarterProject(category, 'dark_red_cinema')
    );

    const entries: AnimeEntry[] = items.map((item) => {
      const titleAr =
        item.anime.titleAr || item.anime.titleEn || item.anime.titleRomaji;
      const providerLabel = PROVIDER_LABELS[item.activeProvider].nameEn;
      return {
        id: `${item.anime.internalId}-${item.episode?.id ?? item.rank}`,
        rank: item.rank,
        animeTitleAr: titleAr,
        animeTitleEn: item.anime.titleEn || item.anime.titleRomaji,
        seasonLabel: item.episode
          ? `الحلقة ${item.episode.episodeNumber}`
          : item.anime.releaseYear
          ? `${item.anime.season || 'ANIME'} ${item.anime.releaseYear}`
          : item.anime.format || 'ANIME',
        episodeNumber: item.episode?.episodeNumber ?? 1,
        episodeTitle: item.episode?.title ?? '',
        genres: item.anime.genres.slice(0, 3).join(' · '),
        rating: item.effectiveScore10,
        ratingSource: providerLabel,
        providerId: item.activeProvider,
        originStatus: item.ratingInfo?.status ?? 'missing',
        voteCount: item.ratingInfo?.voteCount ?? null,
        quote: '',
        imageUrl:
          item.episode?.stillUrl ||
          item.anime.posterUrl ||
          base.characterImage.url,
        imageFocusX: 50,
        imageFocusY: 22,
        imageZoom: 1,
      };
    });

    const firstImg = items[0]?.anime.backdropUrl || items[0]?.anime.posterUrl;
    const activeProviderName = PROVIDER_LABELS[config.provider].nameEn;
    const project: DesignProject = {
      ...base,
      name: `تصنيف ${PROVIDER_LABELS[config.provider].nameAr} (${items.length})`,
      selectedProvider: config.provider,
      ratingStyle: {
        ...base.ratingStyle,
        mixedSourceMode: config.mixedSourceMode,
      },
      backgroundImage: {
        ...base.backgroundImage,
        url: firstImg || base.backgroundImage.url,
      },
      header: {
        ...base.header,
        arabicTitle:
          category === 'top_episodes'
            ? 'أعلى حلقات الأنمي تقييماً'
            : 'ترتيب الأنميات الأعلى تقييماً',
        englishTitle: config.mixedSourceMode
          ? 'MIXED SOURCE ANIME RANKINGS'
          : `${activeProviderName.toUpperCase()} RANKINGS`,
        ratingSource: activeProviderName,
        customSubtitle: config.mixedSourceMode
          ? 'نتائج مرتبة مع دمج مصادر التقييم الموضحة على كل بطاقة'
          : `نتائج مرتبة وفق مصدر ${PROVIDER_LABELS[config.provider].nameAr}`,
      },
      entries,
    };

    loadIntoEditor(project);
  };

  const handleQuickCreateAnimeCard = (anime: NormalizedAnimeRecord) => {
    const base = applyDefaultsToProject(
      createStarterProject('single_episode', 'dark_red_cinema')
    );
    const titleAr = anime.titleAr || anime.titleEn || anime.titleRomaji;
    const chosenProvider: ProviderId = anime.ratingsByProvider.anilist
      ? 'anilist'
      : anime.ratingsByProvider.tenrai
      ? 'tenrai'
      : anime.ratingsByProvider.imdb
      ? 'imdb'
      : 'custom';
    const providerRating = anime.ratingsByProvider[chosenProvider];
    const providerLabel = PROVIDER_LABELS[chosenProvider].nameEn;
    const score10 = getEffectiveScore10(providerRating);

    const project: DesignProject = {
      ...base,
      name: `بطاقة ${titleAr}`,
      selectedProvider: chosenProvider,
      backgroundImage: {
        ...base.backgroundImage,
        url: anime.backdropUrl || anime.posterUrl || base.backgroundImage.url,
      },
      characterImage: {
        ...base.characterImage,
        url: anime.posterUrl || base.characterImage.url,
      },
      header: {
        ...base.header,
        arabicTitle: titleAr,
        englishTitle: (anime.titleEn || anime.titleRomaji).toUpperCase(),
        animeName: titleAr,
        seasonNumber: anime.releaseYear ? String(anime.releaseYear) : '2026',
        episodeNumber: anime.episodeCount
          ? `${anime.episodeCount} حلقة`
          : anime.format || 'TV',
        episodeTitle: anime.studios[0] || '',
        ratingSource: providerLabel,
        customSubtitle: anime.genres.slice(0, 4).join(' · '),
      },
      entries: [
        {
          id: anime.internalId,
          rank: 1,
          animeTitleAr: titleAr,
          animeTitleEn: anime.titleEn || anime.titleRomaji,
          seasonLabel: anime.releaseYear
            ? `${anime.format || 'TV'} · ${anime.releaseYear}`
            : anime.format || 'TV',
          episodeNumber: anime.episodeCount ?? 1,
          episodeTitle: anime.studios[0] || '',
          genres: anime.genres.slice(0, 4).join(' · '),
          rating: score10,
          ratingSource: providerLabel,
          providerId: chosenProvider,
          originStatus: score10 !== null ? 'imported' : 'missing',
          voteCount: providerRating?.voteCount ?? null,
          quote: anime.synopsis.slice(0, 140),
          imageUrl: anime.posterUrl || base.characterImage.url,
          imageFocusX: 50,
          imageFocusY: 25,
          imageZoom: 1,
        },
      ],
    };
    loadIntoEditor(project);
  };

  const handleImportJsonData = (imported: Partial<DesignProject>) => {
    commitProjectChange((prev) => ({
      ...prev,
      ...imported,
      header: imported.header
        ? { ...prev.header, ...imported.header }
        : prev.header,
      entries: imported.entries ?? prev.entries,
    }));
    setActiveSection('editor');
  };

  return (
    <div className="min-h-screen bg-[#101318] text-white flex flex-col">
      <TopNavbar
        activeSection={activeSection}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onNavigate={(sec) => {
          setActiveSection(sec);
          setMobileMenuOpen(false);
        }}
        onCreateNew={() => setActiveSection('create')}
        onOpenDataModal={() => setDataModalOpen(true)}
      />

      <div className="flex-1 flex min-h-0">
        <StudioSidebar
          activeSection={activeSection}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onNavigate={setActiveSection}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {activeSection === 'dashboard' && (
            <DashboardView
              savedProjects={savedProjects}
              savedTemplates={savedTemplates}
              exportHistory={exportHistory}
              cachedAnime={cachedAnime}
              favoriteAnimeIds={favoriteIds}
              searchHistory={searchHistory}
              providerStates={providerStates}
              onCreateCategory={handleCreateCategory}
              onOpenProject={loadIntoEditor}
              onDuplicateProject={handleDuplicateSavedProject}
              onDeleteProject={(item) =>
                setDeleteTarget({ type: 'project', item })
              }
              onUseSavedTemplate={(tpl) =>
                loadIntoEditor({
                  ...tpl,
                  id: `proj-${Date.now()}`,
                  name: `${tpl.name} — جديد`,
                })
              }
              onDeleteSavedTemplate={(item) =>
                setDeleteTarget({ type: 'template', item })
              }
              onOpenAnimeDetails={(anime) => {
                setSelectedAnime(anime);
                setActiveSection('episodes');
              }}
              onSearchTerm={(term) => {
                setInitialSearchQuery(term);
                setActiveSection('search');
              }}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'create' && (
            <CreateDesignView
              defaultProvider={settings.defaultProvider}
              defaultAspectRatio={settings.defaultAspectRatio}
              onStartDesign={loadIntoEditor}
              onGoToSearch={() => setActiveSection('search')}
              onGoToRankings={() => setActiveSection('rankings')}
            />
          )}

          {activeSection === 'search' && (
            <AnimeSearchView
              initialQuery={initialSearchQuery}
              cachedAnime={cachedAnime}
              favoriteIds={favoriteIds}
              searchHistory={searchHistory}
              onToggleFavorite={(id) =>
                setFavoriteIds(toggleFavoriteAnimeId(id))
              }
              onPushSearchHistory={(term) =>
                setSearchHistory(pushSearchHistory(term))
              }
              onSaveAnimeRecord={handleSaveAnimeRecord}
              onOpenAnimeDetails={(record) => {
                setSelectedAnime(record);
                setActiveSection('episodes');
              }}
              onQuickCreateAnimeCard={handleQuickCreateAnimeCard}
              onRefreshProviderStatus={refreshProviderStatus}
            />
          )}

          {activeSection === 'episodes' && (
            <AnimeDetailsView
              anime={selectedAnime}
              cachedAnime={cachedAnime}
              favoriteIds={favoriteIds}
              savedAssets={savedAssets}
              defaultProvider={settings.defaultProvider}
              onSelectAnime={setSelectedAnime}
              onSaveAnimeRecord={handleSaveAnimeRecord}
              onSaveUploadedAsset={handleSaveUploadedAsset}
              onToggleFavorite={(id) =>
                setFavoriteIds(toggleFavoriteAnimeId(id))
              }
              onGoToSearch={() => setActiveSection('search')}
              onSendEpisodesToEditor={handleSendEpisodesToEditor}
              onRefreshProviderStatus={refreshProviderStatus}
            />
          )}

          {activeSection === 'rankings' && (
            <RankingEngineView
              cachedAnime={cachedAnime}
              defaultProvider={settings.defaultProvider}
              onGoToSearch={() => setActiveSection('search')}
              onSendRankedToEditor={handleSendRankedToEditor}
            />
          )}

          {activeSection === 'gallery' && (
            <TemplateGalleryView
              onSelectTemplate={(tpl) =>
                loadIntoEditor(applyDefaultsToProject(tpl))
              }
            />
          )}

          {activeSection === 'projects' && (
            <MyProjectsView
              savedProjects={savedProjects}
              savedTemplates={savedTemplates}
              savedAssets={savedAssets}
              exportHistory={exportHistory}
              onOpenProject={loadIntoEditor}
              onDuplicateProject={handleDuplicateSavedProject}
              onDeleteProject={(item) =>
                setDeleteTarget({ type: 'project', item })
              }
              onUseTemplate={(tpl) =>
                loadIntoEditor({
                  ...tpl,
                  id: `proj-${Date.now()}`,
                  name: `${tpl.name} — جديد`,
                })
              }
              onDeleteTemplate={(item) =>
                setDeleteTarget({ type: 'template', item })
              }
              onSaveAsset={handleSaveUploadedAsset}
              onDeleteAsset={async (id) =>
                setSavedAssets(await idbDeleteAsset(id))
              }
              onRefreshAllStores={refreshAllStores}
              onClearCaches={async () => {
                await clearAllStudioCaches();
                setSearchHistory([]);
                await refreshAllStores();
              }}
            />
          )}

          {activeSection === 'sources' && (
            <DataSourcesView
              providerStates={providerStates}
              enabledProviders={settings.enabledProviders}
              onToggleProvider={(pid, enabled) => {
                const next: AppSettings = {
                  ...settings,
                  enabledProviders: {
                    ...settings.enabledProviders,
                    [pid]: enabled,
                  },
                };
                setSettings(next);
                saveAppSettings(next);
              }}
              onRefreshStatus={refreshProviderStatus}
              onImportImdbJsonAnime={async (record) => {
                await handleSaveAnimeRecord(record);
                setSelectedAnime(record);
                setActiveSection('episodes');
              }}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={(next) => {
                setSettings(next);
                saveAppSettings(next);
              }}
            />
          )}

          {activeSection === 'editor' && (
            <EditorView
              project={currentProject}
              savedAssets={savedAssets}
              canUndo={pastHistory.length > 0}
              canRedo={futureHistory.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onUpdateProject={commitProjectChange}
              onSwitchCategory={handleSwitchCategory}
              onSaveProject={handleSaveCurrentProject}
              onSaveAsTemplate={handleSaveAsTemplate}
              onDuplicateProject={handleDuplicateCurrentProject}
              onResetProject={handleResetCurrentProject}
              onExportCompleted={handleExportCompleted}
              onSaveUploadedAsset={handleSaveUploadedAsset}
            />
          )}
        </div>
      </div>

      <DataManagerModal
        open={dataModalOpen}
        project={currentProject}
        onImportProjectData={handleImportJsonData}
        onClose={() => setDataModalOpen(false)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={
          deleteTarget?.type === 'template'
            ? 'حذف القالب المحفوظ'
            : 'حذف التصميم'
        }
        message={`هل تريد بالتأكيد حذف "${deleteTarget?.item.name ?? ''}"؟ لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="حذف نهائي"
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'project') {
            setSavedProjects(await idbDeleteProject(deleteTarget.item.id));
          } else {
            setSavedTemplates(await idbDeleteTemplate(deleteTarget.item.id));
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
