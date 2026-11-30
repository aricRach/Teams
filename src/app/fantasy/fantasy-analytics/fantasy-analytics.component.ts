import {Component, inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {FantasyAnalyticsService} from '../services/fantasy-analytics.service';
import {FantasyResultsService} from '../services/fantasy-results.service';
import {DateFilterComponent} from '../../shared/date-filter/date-filter.component';
import {DataLayoutComponent} from '../../shared/layouts/data-layout/data-layout.component';

@Component({
  selector: 'app-fantasy-analytics',
  imports: [DateFilterComponent, DataLayoutComponent, RouterLink],
  providers: [FantasyAnalyticsService, FantasyResultsService],
  templateUrl: './fantasy-analytics.component.html',
  styleUrl: './fantasy-analytics.component.scss'
})
export class FantasyAnalyticsComponent {
  protected fantasyAnalyticsService = inject(FantasyAnalyticsService);
}
