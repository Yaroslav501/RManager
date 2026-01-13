package models

type Settings struct {
	ID            uint `gorm:"primaryKey" json:"id"`
	MaxWagons     int  `json:"max_wagons" gorm:"default:100"`
	MaxSpeed      int  `json:"max_speed" gorm:"default:400"`
	MaxRecurCount int  `json:"max_recur_count" gorm:"default:20"`
}
