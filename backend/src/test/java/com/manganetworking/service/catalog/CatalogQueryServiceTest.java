package com.manganetworking.service.catalog;

import com.manganetworking.domain.enums.WorkPublicationType;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.catalog.dto.CatalogPageResponseDto;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Fetch;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CatalogQueryServiceTest {

    @Mock
    private WorkRepository workRepository;

    @Mock
    private ChapterRepository chapterRepository;

    private CatalogQueryService service;

    @BeforeEach
    void setUp() {
        service = new CatalogQueryService(workRepository, chapterRepository);
        lenient().when(workRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));
        lenient().when(workRepository.count(any(Specification.class))).thenReturn(0L);
    }

    @ParameterizedTest
    @ValueSource(strings = {"ONE_SHOT", "one-shot", "ONESHOT", " One-Shot "})
    @DisplayName("parsePublicationType aceita variações de ONE_SHOT (case-insensitive)")
    void parsePublicationType_oneShotVariants(String raw) {
        assertThat(service.parsePublicationType(raw)).isEqualTo(WorkPublicationType.ONE_SHOT);
    }

    @ParameterizedTest
    @ValueSource(strings = {"SERIALIZED", "serialized", "SERIES", "serie", " Serialized "})
    @DisplayName("parsePublicationType aceita variações de SERIALIZED (case-insensitive)")
    void parsePublicationType_serializedVariants(String raw) {
        assertThat(service.parsePublicationType(raw)).isEqualTo(WorkPublicationType.SERIALIZED);
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   ", "desconhecido", "volume", "INVALIDO"})
    @DisplayName("parsePublicationType retorna null para valor desconhecido ou vazio sem lançar exceção")
    void parsePublicationType_unknownOrBlankReturnsNull(String raw) {
        assertThat(service.parsePublicationType(raw)).isNull();
    }

    @Test
    @DisplayName("search com tipoPublicacao='one-shot' aplica filtro WorkPublicationType.ONE_SHOT na Specification")
    void search_oneShotFiltersByPublicationType() {
        Specification<WorkEntity> spec = captureSearchSpec("one-shot");

        CriteriaContext ctx = mockCriteriaContext();
        spec.toPredicate(ctx.root(), ctx.query(), ctx.cb());

        verify(ctx.cb()).equal(ctx.publicationTypePath(), WorkPublicationType.ONE_SHOT);
    }

    @Test
    @DisplayName("search com tipoPublicacao='ONE_SHOT' aplica filtro WorkPublicationType.ONE_SHOT na Specification")
    void search_oneShotUpperFiltersByPublicationType() {
        Specification<WorkEntity> spec = captureSearchSpec("ONE_SHOT");

        CriteriaContext ctx = mockCriteriaContext();
        spec.toPredicate(ctx.root(), ctx.query(), ctx.cb());

        verify(ctx.cb()).equal(ctx.publicationTypePath(), WorkPublicationType.ONE_SHOT);
    }

    @Test
    @DisplayName("search com tipoPublicacao='serialized' aplica filtro WorkPublicationType.SERIALIZED na Specification")
    void search_serializedFiltersByPublicationType() {
        Specification<WorkEntity> spec = captureSearchSpec("serialized");

        CriteriaContext ctx = mockCriteriaContext();
        spec.toPredicate(ctx.root(), ctx.query(), ctx.cb());

        verify(ctx.cb()).equal(ctx.publicationTypePath(), WorkPublicationType.SERIALIZED);
    }

    @Test
    @DisplayName("search com tipoPublicacao desconhecido cai em null e não adiciona predicado de publicationType")
    void search_unknownPublicationTypeDoesNotFilter() {
        Specification<WorkEntity> spec = captureSearchSpec("valor-desconhecido");

        CriteriaContext ctx = mockCriteriaContext();
        spec.toPredicate(ctx.root(), ctx.query(), ctx.cb());

        verify(ctx.cb(), never()).equal(any(), any(WorkPublicationType.class));
    }

    @Test
    @DisplayName("Sobrecarga legada de search delega com tipoPublicacao=null sem filtrar")
    void search_legacyOverloadDelegatesWithoutPublicationTypeFilter() {
        CatalogPageResponseDto response = service.search(
                null, null, null, null, null, "relevance", false, 0, 24);
        assertThat(response.items()).isEmpty();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Specification<WorkEntity>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(workRepository).findAll(captor.capture(), any(Pageable.class));

        CriteriaContext ctx = mockCriteriaContext();
        captor.getValue().toPredicate(ctx.root(), ctx.query(), ctx.cb());

        verify(ctx.cb(), never()).equal(any(), any(WorkPublicationType.class));
    }

    private Specification<WorkEntity> captureSearchSpec(String tipoPublicacao) {
        service.search(null, null, null, null, null, "relevance", false, tipoPublicacao, 0, 24);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Specification<WorkEntity>> captor = ArgumentCaptor.forClass(Specification.class);
        verify(workRepository).findAll(captor.capture(), any(Pageable.class));
        return captor.getValue();
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private CriteriaContext mockCriteriaContext() {
        Root<WorkEntity> root = mock(Root.class);
        CriteriaQuery<?> query = mock(CriteriaQuery.class);
        CriteriaBuilder cb = mock(CriteriaBuilder.class);

        when(query.getResultType()).thenReturn((Class) WorkEntity.class);
        Fetch authorFetch = mock(Fetch.class);
        when(root.fetch(anyString(), any())).thenReturn(authorFetch);
        when(authorFetch.fetch(anyString(), any())).thenReturn(mock(Fetch.class));

        Path statusPath = mock(Path.class);
        Path<String> statusStringPath = mock(Path.class);
        when(root.get("status")).thenReturn(statusPath);
        when(statusPath.as(String.class)).thenReturn(statusStringPath);
        when(statusStringPath.in(any(java.util.Collection.class))).thenReturn(mock(Predicate.class));

        Path publicationTypePath = mock(Path.class);
        lenient().when(root.get("publicationType")).thenReturn(publicationTypePath);
        lenient().when(cb.not(any())).thenReturn(mock(Predicate.class));
        lenient().when(cb.equal(any(), any())).thenReturn(mock(Predicate.class));
        lenient().when(cb.and(any(Predicate[].class))).thenReturn(mock(Predicate.class));

        return new CriteriaContext(root, query, cb, publicationTypePath);
    }

    private record CriteriaContext(
            Root<WorkEntity> root,
            CriteriaQuery<?> query,
            CriteriaBuilder cb,
            Path<?> publicationTypePath
    ) {}
}
